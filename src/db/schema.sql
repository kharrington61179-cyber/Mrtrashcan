-- Mr. Trashcan — Neon Postgres Database Schema
-- Designed for serverless Postgres (Neon) via @neondatabase/serverless

-- ============================================================
-- USERS & AUTH
-- ============================================================

CREATE TABLE accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  phone           TEXT,
  password_hash   TEXT NOT NULL,
  stripe_customer_id TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token           TEXT NOT NULL UNIQUE,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sessions_account ON sessions(account_id);
CREATE INDEX idx_sessions_token ON sessions(token);

-- ============================================================
-- PROPERTIES
-- ============================================================

CREATE TABLE properties (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  street_address  TEXT NOT NULL,
  unit            TEXT,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL,
  zip_code        TEXT NOT NULL,
  relationship    TEXT NOT NULL DEFAULT 'self' 
                  CHECK (relationship IN ('self', 'vacation', 'rental', 'family', 'other')),
  is_primary      BOOLEAN NOT NULL DEFAULT false,
  gate_code       TEXT,
  can_location    TEXT DEFAULT 'garage'
                  CHECK (can_location IN ('garage', 'side-yard', 'backyard', 'driveway', 'carport', 'other')),
  hoa_notes       TEXT,
  additional_notes TEXT,
  service_available BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_properties_account ON properties(account_id);

-- ============================================================
-- SCHEDULES (trash & recycling pickup days per property)
-- ============================================================

CREATE TABLE schedules (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id     UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  garbage_day     TEXT NOT NULL CHECK (garbage_day IN 
                  ('Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  recycling_day   TEXT CHECK (recycling_day IN 
                  ('Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  same_as_garbage BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_schedules_property ON schedules(property_id);

-- ============================================================
-- PLANS & SUBSCRIPTIONS
-- ============================================================

CREATE TABLE plans (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  description     TEXT NOT NULL,
  weekly_price    INTEGER NOT NULL,  -- cents (e.g. 1000 = $10.00)
  monthly_price   INTEGER NOT NULL,  -- cents
  features        JSONB NOT NULL DEFAULT '[]',
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed plans
INSERT INTO plans (name, slug, description, weekly_price, monthly_price, features) VALUES
  ('Trash Can Retrieval', 'retrieval',
   'We take bins to the curb and bring them back.',
   1000, 3400,
   '["Curb service","Photo verification","Basic notifications"]'),
  ('Back & Forth', 'back-and-forth',
   'Full service: curb to garage or storage.',
   1500, 4900,
   '["Everything in Retrieval","Return to storage location","Gate code handled","Priority support"]'),
  ('Apartment Valet Trash', 'apartment-valet',
   'Designed for apartments and property managers.',
   2000, 6900,
   '["Door-to-door collection","Evening pickup","Bulk scheduling","Multi-unit dashboard"]');

CREATE TABLE subscriptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  property_id     UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  plan_id         UUID NOT NULL REFERENCES plans(id),
  billing_cycle   TEXT NOT NULL DEFAULT 'weekly'
                  CHECK (billing_cycle IN ('weekly', 'monthly')),
  status          TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'trialing', 'paused', 'cancelled', 'expired')),
  stripe_subscription_id TEXT,
  trial_end       TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end   TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  cancelled_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_account ON subscriptions(account_id);
CREATE INDEX idx_subscriptions_property ON subscriptions(property_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);

-- ============================================================
-- SERVICE HISTORY & PHOTOS
-- ============================================================

CREATE TABLE services (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  property_id     UUID NOT NULL REFERENCES properties(id),
  scheduled_date  DATE NOT NULL,
  service_type    TEXT NOT NULL DEFAULT 'garbage'
                  CHECK (service_type IN ('garbage', 'recycling', 'both')),
  status          TEXT NOT NULL DEFAULT 'scheduled'
                  CHECK (status IN ('scheduled', 'en-route', 'completed', 'skipped', 'missed')),
  crew_notes      TEXT,
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_services_subscription ON services(subscription_id);
CREATE INDEX idx_services_property ON services(property_id);
CREATE INDEX idx_services_status ON services(status);
CREATE INDEX idx_services_date ON services(scheduled_date);

CREATE TABLE service_photos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id      UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  photo_type      TEXT NOT NULL CHECK (photo_type IN ('before', 'after')),
  image_url       TEXT NOT NULL,
  taken_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified        BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX idx_photos_service ON service_photos(service_id);

-- ============================================================
-- INVOICES & PAYMENTS
-- ============================================================

CREATE TABLE invoices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id),
  account_id      UUID NOT NULL REFERENCES accounts(id),
  amount_cents    INTEGER NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'usd',
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  stripe_invoice_id TEXT,
  payment_method  TEXT,
  notes           TEXT,
  paid_at         TIMESTAMPTZ,
  due_date        DATE NOT NULL,
  period_start    DATE NOT NULL,
  period_end      DATE NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_invoices_account ON invoices(account_id);
CREATE INDEX idx_invoices_subscription ON invoices(subscription_id);
CREATE INDEX idx_invoices_status ON invoices(status);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================

CREATE TABLE notification_preferences (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  service_reminder    BOOLEAN NOT NULL DEFAULT true,
  crew_en_route       BOOLEAN NOT NULL DEFAULT true,
  service_completed   BOOLEAN NOT NULL DEFAULT true,
  payment_reminder    BOOLEAN NOT NULL DEFAULT true,
  email_enabled       BOOLEAN NOT NULL DEFAULT true,
  sms_enabled         BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(account_id)
);

CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  type            TEXT NOT NULL
                  CHECK (type IN ('service_reminder', 'crew_en_route', 'service_completed',
                                  'payment_reminder', 'payment_receipt', 'welcome')),
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  channel         TEXT NOT NULL DEFAULT 'email'
                  CHECK (channel IN ('email', 'sms', 'push')),
  read            BOOLEAN NOT NULL DEFAULT false,
  sent_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_account ON notifications(account_id);
CREATE INDEX idx_notifications_read ON notifications(account_id, read);

-- ============================================================
-- SUPPORT TICKETS (optional)
-- ============================================================

CREATE TABLE support_tickets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  subject         TEXT NOT NULL,
  message         TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tickets_account ON support_tickets(account_id);
CREATE INDEX idx_tickets_status ON support_tickets(status);

-- ============================================================
-- UPDATED AT TRIGGER HELPER
-- ============================================================

CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to tables with updated_at
CREATE TRIGGER trg_accounts_updated_at
  BEFORE UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION update_timestamp();
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION update_timestamp();
CREATE TRIGGER trg_schedules_updated_at
  BEFORE UPDATE ON schedules FOR EACH ROW EXECUTE FUNCTION update_timestamp();
CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_timestamp();
CREATE TRIGGER trg_notification_prefs_updated_at
  BEFORE UPDATE ON notification_preferences FOR EACH ROW EXECUTE FUNCTION update_timestamp();
CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets FOR EACH ROW EXECUTE FUNCTION update_timestamp();
