-- Mr. Trashcan — Runner Portal Workforce Management Schema
-- Applied to Neon serverless Postgres

-- ============================================================
-- RUNNERS (field crew / gig workers)
-- ============================================================

CREATE TABLE runners (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  email             TEXT NOT NULL UNIQUE,
  phone             TEXT NOT NULL,
  password_hash     TEXT NOT NULL,
  vehicle           TEXT,                    -- e.g. "Ford F-150", "Toyota Tacoma"
  license_plate     TEXT,
  insurance_info    TEXT,                    -- provider + policy number
  background_check  BOOLEAN NOT NULL DEFAULT false,
  availability      JSONB DEFAULT '[]',      -- array of day preferences
  profile_photo_url TEXT,
  rating            NUMERIC(3,2) DEFAULT 5.00,
  total_routes      INTEGER DEFAULT 0,
  total_earnings    INTEGER DEFAULT 0,       -- cents
  status            TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_runners_status ON runners(status);

-- ============================================================
-- ROUTES (assigned daily route for a runner)
-- ============================================================

CREATE TABLE routes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  runner_id         UUID NOT NULL REFERENCES runners(id) ON DELETE CASCADE,
  town              TEXT NOT NULL,
  date              DATE NOT NULL,
  estimated_time    INTEGER,                 -- estimated duration in minutes
  estimated_mileage NUMERIC(5,1),
  actual_time       INTEGER,                 -- actual duration in minutes
  actual_mileage    NUMERIC(5,1),
  earnings          INTEGER DEFAULT 0,       -- cents
  status            TEXT NOT NULL DEFAULT 'assigned'
                    CHECK (status IN ('assigned', 'in_progress', 'completed', 'cancelled')),
  started_at        TIMESTAMPTZ,
  completed_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_routes_runner ON routes(runner_id);
CREATE INDEX idx_routes_date ON routes(date);
CREATE INDEX idx_routes_status ON routes(status);

-- ============================================================
-- STOPS (individual service stops on a route)
-- ============================================================

CREATE TABLE stops (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id          UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  customer_id       UUID,                    -- FK to accounts table (nullable for demo)
  address           TEXT NOT NULL,
  unit              TEXT,
  city              TEXT NOT NULL,
  state             TEXT NOT NULL,
  zip_code          TEXT NOT NULL,
  instructions      TEXT,                    -- gate code, can location, etc.
  service_type      TEXT NOT NULL DEFAULT 'garbage'
                    CHECK (service_type IN ('garbage', 'recycling', 'both')),
  stop_order        INTEGER DEFAULT 0,       -- sequence in the route
  before_photo_url  TEXT,                    -- S3/upload URL
  after_photo_url   TEXT,                    -- S3/upload URL
  gps_lat           NUMERIC(10,7),
  gps_lng           NUMERIC(10,7),
  completed         BOOLEAN NOT NULL DEFAULT false,
  completed_at      TIMESTAMPTZ,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_stops_route ON stops(route_id);
CREATE INDEX idx_stops_completed ON stops(route_id, completed);

-- ============================================================
-- RUNNER PAYMENTS (payouts to runners)
-- ============================================================

CREATE TABLE runner_payments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  runner_id         UUID NOT NULL REFERENCES runners(id) ON DELETE CASCADE,
  route_id          UUID REFERENCES routes(id),
  amount            INTEGER NOT NULL,        -- cents
  bonus             INTEGER DEFAULT 0,       -- cents
  payment_date      DATE,
  payment_method    TEXT DEFAULT 'direct_deposit'
                    CHECK (payment_method IN ('direct_deposit', 'check', 'cash')),
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'processing', 'paid', 'failed')),
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_runner_payments_runner ON runner_payments(runner_id);
CREATE INDEX idx_runner_payments_status ON runner_payments(status);
CREATE INDEX idx_runner_payments_date ON runner_payments(payment_date);

-- ============================================================
-- UPDATED AT TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION runner_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_runners_updated_at
  BEFORE UPDATE ON runners FOR EACH ROW EXECUTE FUNCTION runner_update_timestamp();
CREATE TRIGGER trg_routes_updated_at
  BEFORE UPDATE ON routes FOR EACH ROW EXECUTE FUNCTION runner_update_timestamp();
