import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { randomBytes, scryptSync } from "node:crypto";

// ─── Plans ────────────────────────────────────────────────────────

export const getPlans = createServerFn({ method: "GET" }).handler(async () => {
  const db = sql();
  const plans = await db`SELECT * FROM plans WHERE is_active = true ORDER BY weekly_price`;
  return plans.map((p: any) => ({
    ...p,
    created_at: String(p.created_at),
    features: typeof p.features === "string" ? JSON.parse(p.features) : p.features,
  }));
});

// ─── Properties ───────────────────────────────────────────────────

export const createProperty = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;
    street_address: string;
    unit?: string;
    city: string;
    state: string;
    zip_code: string;
    relationship?: string;
    gate_code?: string;
    can_location?: string;
    hoa_notes?: string;
    additional_notes?: string;
    garbage_day: string;
    recycling_day?: string;
    same_as_garbage?: boolean;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Check if this is the first property → make it primary
    const existing = await db`SELECT id FROM properties WHERE account_id = ${data.account_id}`;
    const isPrimary = existing.length === 0;

    const result = await db`
      INSERT INTO properties (
        account_id, street_address, unit, city, state, zip_code,
        relationship, is_primary, gate_code, can_location,
        hoa_notes, additional_notes
      ) VALUES (
        ${data.account_id}, ${data.street_address}, ${data.unit || null},
        ${data.city}, ${data.state}, ${data.zip_code},
        ${data.relationship || "self"}, ${isPrimary},
        ${data.gate_code || null}, ${data.can_location || "garage"},
        ${data.hoa_notes || null}, ${data.additional_notes || null}
      )
      RETURNING *
    `;

    const propertyId = result[0].id;

    // Create schedule
    const sameAsGarbage = data.same_as_garbage ?? true;
    await db`
      INSERT INTO schedules (property_id, garbage_day, recycling_day, same_as_garbage)
      VALUES (
        ${propertyId}, ${data.garbage_day},
        ${sameAsGarbage ? data.garbage_day : (data.recycling_day || data.garbage_day)},
        ${sameAsGarbage}
      )
    `;

    return { ok: true, property: result[0] };
  });

export const getProperties = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT p.*, s.garbage_day, s.recycling_day, sub.plan_id, pl.name as plan_name
      FROM properties p
      LEFT JOIN schedules s ON s.property_id = p.id
      LEFT JOIN subscriptions sub ON sub.property_id = p.id AND sub.status = 'active'
      LEFT JOIN plans pl ON pl.id = sub.plan_id
      WHERE p.account_id = ${data.account_id}
      ORDER BY p.is_primary DESC, p.created_at DESC
    `;
    return rows.map((r: any) => ({ ...r, created_at: String(r.created_at), updated_at: String(r.updated_at) }));
  });

// ─── Subscriptions ────────────────────────────────────────────────

export const createSubscription = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;
    property_id: string;
    plan_id: string;
    billing_cycle: "weekly" | "monthly";
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const trialEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const periodEnd =
      data.billing_cycle === "weekly"
        ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const result = await db`
      INSERT INTO subscriptions (account_id, property_id, plan_id, billing_cycle, current_period_end, status, trial_end)
      VALUES (${data.account_id}, ${data.property_id}, ${data.plan_id}, ${data.billing_cycle}, ${periodEnd}, 'trialing', ${trialEnd})
      RETURNING *
    `;

    return { ok: true, subscription: result[0] };
  });

export const getSubscriptions = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT sub.*, pl.name as plan_name, pl.slug as plan_slug,
             pl.weekly_price, pl.monthly_price,
             p.street_address, p.city, p.state
      FROM subscriptions sub
      JOIN plans pl ON pl.id = sub.plan_id
      JOIN properties p ON p.id = sub.property_id
      WHERE sub.account_id = ${data.account_id}
      ORDER BY sub.created_at DESC
    `;
    return rows.map((r: any) => ({
      ...r,
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
      current_period_start: String(r.current_period_start),
      current_period_end: String(r.current_period_end),
    }));
  });

// ─── Dashboard Data ────────────────────────────────────────────────

// ─── Trial Status ─────────────────────────────────────────────

export const getTrialStatus = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT status, trial_end, current_period_end
      FROM subscriptions
      WHERE account_id = ${data.account_id} AND status = 'trialing'
      ORDER BY created_at DESC LIMIT 1
    `;
    if (rows.length === 0) return null;
    const sub = rows[0];
    const trialEnd = sub.trial_end ? new Date(sub.trial_end) : null;
    const daysLeft = trialEnd
      ? Math.max(0, Math.ceil((trialEnd.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : 0;
    return {
      status: sub.status,
      trial_end: trialEnd ? trialEnd.toISOString() : null,
      days_remaining: daysLeft,
    };
  });

// ─── Dashboard Data ────────────────────────────────────────────────

export const getDashboardData = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const [properties, subscriptions, services, upcomingService] = await Promise.all([
      db`SELECT COUNT(*)::int as cnt FROM properties WHERE account_id = ${data.account_id}`,
      db`SELECT COUNT(*)::int as cnt FROM subscriptions WHERE account_id = ${data.account_id}`,
      db`SELECT s.*, p.street_address FROM services s
         JOIN properties p ON p.id = s.property_id
         WHERE p.account_id = ${data.account_id}
         ORDER BY s.scheduled_date DESC LIMIT 5`,
      db`SELECT s.*, p.street_address, pl.name as plan_name
         FROM subscriptions sub
         JOIN services s ON s.subscription_id = sub.id
         JOIN properties p ON p.id = s.property_id
         JOIN plans pl ON pl.id = sub.plan_id
         WHERE sub.account_id = ${data.account_id}
           AND s.status = 'scheduled'
         ORDER BY s.scheduled_date ASC LIMIT 1`,
    ]);

    const photoCount = await db`
      SELECT COUNT(*)::int as cnt FROM service_photos sp
      JOIN services s ON s.id = sp.service_id
      JOIN properties p ON p.id = s.property_id
      WHERE p.account_id = ${data.account_id}
    `;

    return {
      propertyCount: properties[0].cnt,
      subscriptionCount: subscriptions[0].cnt,
      photoCount: photoCount[0].cnt,
      recentServices: services.map((r: any) => ({
        ...r,
        scheduled_date: String(r.scheduled_date),
        created_at: String(r.created_at),
      })),
      upcomingService: upcomingService.length > 0 ? {
        ...upcomingService[0],
        scheduled_date: String(upcomingService[0].scheduled_date),
      } : null,
    };
  });

// ─── Service History ──────────────────────────────────────────────

export const getServiceHistory = createServerFn({ method: "GET" })
  .validator((d: { account_id: string; status?: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    let query = db`
      SELECT s.*, p.street_address, p.city
      FROM services s
      JOIN properties p ON p.id = s.property_id
      WHERE p.account_id = ${data.account_id}
    `;
    if (data.status && data.status !== "all") {
      query = db`
        SELECT s.*, p.street_address, p.city
        FROM services s
        JOIN properties p ON p.id = s.property_id
        WHERE p.account_id = ${data.account_id} AND s.status = ${data.status}
      `;
    }
    const rows = await query` ORDER BY s.scheduled_date DESC LIMIT 20`;
    return rows.map((r: any) => ({
      ...r,
      scheduled_date: String(r.scheduled_date),
      created_at: String(r.created_at),
      completed_at: r.completed_at ? String(r.completed_at) : null,
    }));
  });

// ─── Service Photos ───────────────────────────────────────────────

export const getServicePhotos = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT sp.*, s.scheduled_date, s.service_type, p.street_address
      FROM service_photos sp
      JOIN services s ON s.id = sp.service_id
      JOIN properties p ON p.id = s.property_id
      WHERE p.account_id = ${data.account_id}
      ORDER BY sp.taken_at DESC
    `;
    return rows.map((r: any) => ({
      ...r,
      taken_at: String(r.taken_at),
      scheduled_date: String(r.scheduled_date),
    }));
  });

// ─── Billing / Invoices ──────────────────────────────────────────

export const getInvoices = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT inv.*, pl.name as plan_name
      FROM invoices inv
      JOIN subscriptions sub ON sub.id = inv.subscription_id
      JOIN plans pl ON pl.id = sub.plan_id
      WHERE inv.account_id = ${data.account_id}
      ORDER BY inv.due_date DESC LIMIT 12
    `;
    return rows.map((r: any) => ({
      ...r,
      created_at: String(r.created_at),
      due_date: String(r.due_date),
      period_start: String(r.period_start),
      period_end: String(r.period_end),
    }));
  });

// ─── Full Signup (batch create) ──────────────────────────────────

export const completeSignup = createServerFn({ method: "POST" })
  .validator((d: {
    name: string;
    email: string;
    phone: string;
    password: string;
    street_address: string;
    unit?: string;
    city: string;
    state: string;
    zip_code: string;
    gate_code?: string;
    can_location?: string;
    hoa_notes?: string;
    additional_notes?: string;
    garbage_day: string;
    recycling_day?: string;
    same_as_garbage: boolean;
    plan_slug: string;
    billing_cycle: "weekly" | "monthly";
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // 1. Create account (inline hash)
    const salt = randomBytes(32).toString("hex");
    const hash = scryptSync(data.password, salt, 64, { cost: 16384 }).toString("hex");
    const passwordHash = `${salt}:${hash}`;

    const acctResult = await db`
      INSERT INTO accounts (name, email, phone, password_hash)
      VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash})
      RETURNING id
    `;
    const accountId = acctResult[0].id;

    // 2. Notification prefs
    await db`INSERT INTO notification_preferences (account_id) VALUES (${accountId})`;

    // 3. Property
    const propResult = await db`
      INSERT INTO properties (account_id, street_address, unit, city, state, zip_code,
        is_primary, gate_code, can_location, hoa_notes, additional_notes)
      VALUES (${accountId}, ${data.street_address}, ${data.unit || null},
        ${data.city}, ${data.state}, ${data.zip_code}, true,
        ${data.gate_code || null}, ${data.can_location || "garage"},
        ${data.hoa_notes || null}, ${data.additional_notes || null})
      RETURNING id
    `;
    const propertyId = propResult[0].id;

    // 4. Schedule
    const garbageDay = data.garbage_day;
    const recyclingDay = data.same_as_garbage ? garbageDay : (data.recycling_day || garbageDay);
    await db`
      INSERT INTO schedules (property_id, garbage_day, recycling_day, same_as_garbage)
      VALUES (${propertyId}, ${garbageDay}, ${recyclingDay}, ${data.same_as_garbage})
    `;

    // 5. Get plan
    const plans = await db`SELECT id FROM plans WHERE slug = ${data.plan_slug}`;
    if (plans.length === 0) throw new Error(`Plan '${data.plan_slug}' not found`);
    const planId = plans[0].id;

    // 6. Subscription (with free trial)
    const trialEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const periodEnd = data.billing_cycle === "weekly"
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    await db`
      INSERT INTO subscriptions (account_id, property_id, plan_id, billing_cycle, current_period_end, status, trial_end)
      VALUES (${accountId}, ${propertyId}, ${planId}, ${data.billing_cycle}, ${periodEnd}, 'trialing', ${trialEnd})
    `;

    // 7. Create session token
    const token = randomBytes(48).toString("hex");
    await db`
      INSERT INTO sessions (account_id, token, expires_at)
      VALUES (${accountId}, ${token}, ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()})
    `;

    return { ok: true, accountId, propertyId, token };
  });
