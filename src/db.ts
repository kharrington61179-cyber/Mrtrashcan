import { neon } from "@neondatabase/serverless";

/**
 * Serverless Postgres handle (Neon). Resolves DATABASE_URL lazily so the app
 * builds and serves without a database connected — errors only surface when a
 * query actually executes without the env var.
 *
 * Usage inside createServerFn() or API routes:
 *
 *   import { sql } from "~/db";
 *
 *   const rows = await sql()`select * from accounts limit 10`;
 *   return rows.map(r => ({ ...r, created_at: String(r.created_at) }));
 */
export const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set — connect a database via the Neon card before running queries.",
    );
  }
  return neon(url);
};

/**
 * Row type helpers for common tables.
 * These map the SQL column types to TS so callers don't need to cast manually.
 */
export interface AccountRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  stripe_customer_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PropertyRow {
  id: string;
  account_id: string;
  street_address: string;
  unit: string | null;
  city: string;
  state: string;
  zip_code: string;
  relationship: string;
  is_primary: boolean;
  gate_code: string | null;
  can_location: string;
  hoa_notes: string | null;
  additional_notes: string | null;
  service_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionRow {
  id: string;
  account_id: string;
  property_id: string;
  plan_id: string;
  billing_cycle: "weekly" | "monthly";
  status: "active" | "trialing" | "paused" | "cancelled" | "expired";
  stripe_subscription_id: string | null;
  trial_end: string | null;
  current_period_start: string;
  current_period_end: string;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  subscription_id: string;
  property_id: string;
  scheduled_date: string;
  service_type: "garbage" | "recycling" | "both";
  status: "scheduled" | "en-route" | "completed" | "skipped" | "missed";
  crew_notes: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface ServicePhotoRow {
  id: string;
  service_id: string;
  photo_type: "before" | "after";
  image_url: string;
  taken_at: string;
  verified: boolean;
}

export interface PlanRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  weekly_price: number;
  monthly_price: number;
  features: string[];
  is_active: boolean;
  created_at: string;
}

export interface InvoiceRow {
  id: string;
  subscription_id: string;
  account_id: string;
  amount_cents: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "refunded";
  stripe_invoice_id: string | null;
  payment_method: string | null;
  notes: string | null;
  paid_at: string | null;
  due_date: string;
  period_start: string;
  period_end: string;
  created_at: string;
}
