// Standalone auth + API handler — all /api/* routes. Bundled as Vercel auth.func
import { neon } from "@neondatabase/serverless";
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "node:crypto";

// ─── Helpers ───────────────────────────────────────────────────────

async function readBody(req: any): Promise<any> {
  return new Promise((resolve) => {
    const chunks: any[] = [];
    req.on("data", (c: any) => chunks.push(c));
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString())); }
      catch { resolve({}); }
    });
  });
}

async function readRawBody(req: any): Promise<string> {
  return new Promise((resolve) => {
    const chunks: any[] = [];
    req.on("data", (c: any) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString()));
  });
}

/** Validate admin token — returns account_id or sends 401 and returns null */
async function requireAdmin(req: any, res: any, sql: any): Promise<string | null> {
  const auth = (req.headers["authorization"] || "").replace("Bearer ", "");
  if (!auth) {
    res.statusCode = 401;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "Authentication required" }));
    return null;
  }
  const sessions = await sql`SELECT account_id FROM sessions WHERE token = ${auth} AND expires_at > now()`;
  if (sessions.length === 0) {
    res.statusCode = 401;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "Invalid or expired session" }));
    return null;
  }
  const acct = await sql`SELECT id, role FROM accounts WHERE id = ${sessions[0].account_id} AND role = 'admin'`;
  if (acct.length === 0) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "Admin access required" }));
    return null;
  }
  return acct[0].id;
}

/** Call Stripe REST API directly — no SDK dependency */
async function stripeFetch(path: string, opts: { method?: string; body?: string } = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method: opts.method || "POST",
    headers: {
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: opts.body || "",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Stripe API error ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

/** Verify Stripe webhook signature using HMAC-SHA256 */
function verifyStripeSig(payload: string, sigHeader: string, secret: string): boolean {
  const parts: Record<string, string> = {};
  sigHeader.split(",").forEach((p) => {
    const [k, v] = p.trim().split("=");
    parts[k] = v || "";
  });
  const timestamp = parts.t;
  const sig = parts.v1;
  if (!timestamp || !sig) return false;
  const signed = `${timestamp}.${payload}`;
  const expected = createHmac("sha256", secret).update(signed).digest("hex");
  try { return timingSafeEqual(Buffer.from(sig), Buffer.from(expected)); }
  catch { return false; }
}

// Stripe Price IDs (pre-created in Stripe dashboard)
const PRICE_IDS: Record<string, string> = {
  "retrieval": "price_1Tyxc9DBjFR6D8fg3cgEuhzj",
  "back-and-forth": "price_1Tyxc9DBjFR6D8fgzW7VDNHm",
  "apartment-valet": "price_1TyxcADBjFR6D8fgWEYuK3NS",
};

const KEY_LEN = 64;
const COST = 16384;

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, KEY_LEN, { cost: COST });
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function hashPassword(password: string): string {
  const salt = randomBytes(32).toString("hex");
  const hash = scryptSync(password, salt, KEY_LEN, { cost: COST }).toString("hex");
  return `${salt}:${hash}`;
}

// ─── Main Handler ──────────────────────────────────────────────────

export default async function handler(req: any, res: any) {
  if (req.method !== "POST" && req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "Method not allowed" }));
    return;
  }

  try {
    const data = req.method === "POST" ? await readBody(req) : {};
    const action = (new URL(req.url, "http://localhost").pathname).replace(/\/+$/, "");
    const sql = neon(process.env.DATABASE_URL || "");

    // ═══════════════════════════════════════════════════════════════
    // SIGN IN
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/auth/signin") {
      const rows = await sql`SELECT id, name, email, password_hash, role FROM accounts WHERE email = ${data.email}`;
      if (rows.length === 0) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Invalid email or password." }));
        return;
      }
      const acct = rows[0] as any;
      if (!verifyPassword(data.password, acct.password_hash)) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Invalid email or password." }));
        return;
      }
      const token = randomBytes(48).toString("hex");
      await sql`INSERT INTO sessions (account_id, token, expires_at) VALUES (${acct.id}, ${token}, ${new Date(Date.now() + 30 * 86400000).toISOString()})`;
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, token, account: { id: acct.id, name: acct.name, email: acct.email, role: acct.role } }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // SIGNUP — create account + property + schedule + subscription
    // Returns account_id, subscription_id so the frontend can call
    // /api/create-checkout separately for payment.
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/auth/signup") {
      // 1. Create account
      const acct = await sql`
        INSERT INTO accounts (name, email, phone, password_hash, role)
        VALUES (${data.name}, ${data.email}, ${data.phone || ""}, ${hashPassword(data.password)}, 'customer')
        ON CONFLICT (email) DO NOTHING
        RETURNING id, name, email, role
      `;
      if (acct.length === 0) {
        res.statusCode = 409;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Email already exists." }));
        return;
      }
      const accountId = acct[0].id;

      // 2. Notification prefs
      await sql`INSERT INTO notification_preferences (account_id) VALUES (${accountId}) ON CONFLICT (account_id) DO NOTHING`;

      // 3. Property
      const prop = await sql`
        INSERT INTO properties (account_id, street_address, unit, city, state, zip_code, is_primary, gate_code, can_location, hoa_notes, additional_notes)
        VALUES (${accountId}, ${data.street_address}, ${data.unit || null}, ${data.city}, ${data.state}, ${data.zip_code}, true, ${data.gate_code || null}, ${data.can_location || "garage"}, ${data.hoa_notes || null}, ${data.additional_notes || null})
        RETURNING id
      `;

      // 4. Schedule
      const gDay = data.garbage_day;
      const rDay = data.same_as_garbage ? gDay : (data.recycling_day || gDay);
      await sql`INSERT INTO schedules (property_id, garbage_day, recycling_day, same_as_garbage) VALUES (${prop[0].id}, ${gDay}, ${rDay}, ${data.same_as_garbage})`;

      // 5. Plan lookup
      const plans = await sql`SELECT id FROM plans WHERE slug = ${data.plan_slug}`;
      if (plans.length === 0) {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Plan not found.", account_id: accountId }));
        return;
      }

      // 6. Subscription — pending_payment until webhook or manual payment
      const periodEnd = data.billing_cycle === "weekly"
        ? new Date(Date.now() + 7 * 86400000).toISOString()
        : new Date(Date.now() + 30 * 86400000).toISOString();
      const sub = await sql`
        INSERT INTO subscriptions (account_id, property_id, plan_id, billing_cycle, current_period_end, status)
        VALUES (${accountId}, ${prop[0].id}, ${plans[0].id}, ${data.billing_cycle}, ${periodEnd}, 'pending_payment')
        RETURNING id
      `;
      const subscriptionId = sub[0].id;

      // 7. Session token
      const token = randomBytes(48).toString("hex");
      await sql`INSERT INTO sessions (account_id, token, expires_at) VALUES (${accountId}, ${token}, ${new Date(Date.now() + 30 * 86400000).toISOString()})`;

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({
        ok: true,
        token,
        account: { id: acct[0].id, name: acct[0].name, email: acct[0].email, role: acct[0].role },
        account_id: accountId,
        subscription_id: subscriptionId,
      }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // STRIPE CHECKOUT — creates a Stripe Checkout Session and returns URL
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/create-checkout") {
      const { account_id, plan_slug, billing_cycle, subscription_id, success_url, cancel_url } = data;
      if (!account_id || !plan_slug) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "account_id and plan_slug required" }));
        return;
      }

      const priceId = PRICE_IDS[plan_slug];
      if (!priceId) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: `Unknown plan: ${plan_slug}` }));
        return;
      }

      const origin = process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.PUBLIC_URL || "http://localhost:3000";

      // Get account email for Stripe customer lookup
      const accts = await sql`SELECT email, stripe_customer_id FROM accounts WHERE id = ${account_id}::uuid`;
      if (accts.length === 0) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Account not found" }));
        return;
      }
      const email = (accts[0] as any).email;

      // Build form-encoded body for Stripe checkout session
      const params = new URLSearchParams();
      params.set("mode", "subscription");
      params.set("success_url", success_url || `${origin}/signup/success?session_id={CHECKOUT_SESSION_ID}`);
      params.set("cancel_url", cancel_url || `${origin}/signup`);
      params.set("customer_email", email);
      params.set("line_items[0][price]", priceId);
      params.set("line_items[0][quantity]", "1");
      params.set("metadata[account_id]", account_id);
      if (subscription_id) params.set("metadata[subscription_id]", subscription_id);
      params.set("metadata[plan_slug]", plan_slug);
      params.set("metadata[billing_cycle]", billing_cycle || "weekly");
      params.set("allow_promotion_codes", "true");
      params.set("billing_address_collection", "auto");

      try {
        const session = await stripeFetch("/checkout/sessions", { body: params.toString() });

        // Store session ID on subscription for reference
        if (subscription_id && session.id) {
          await sql`UPDATE subscriptions SET stripe_subscription_id = ${session.id} WHERE id = ${subscription_id}::uuid`;
        }

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, url: session.url }));
      } catch (err: any) {
        console.error("Stripe checkout error:", err.message);
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Stripe checkout failed. " + err.message }));
      }
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // VALIDATE SESSION
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/auth/validate") {
      const rows = await sql`
        SELECT a.id, a.name, a.email, a.role
        FROM sessions s JOIN accounts a ON s.account_id = a.id
        WHERE s.token = ${data.token} AND s.expires_at > ${new Date().toISOString()}
      `;
      if (rows.length === 0) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Invalid session." }));
        return;
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, account: rows[0] }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // STRIPE WEBHOOK
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/stripe/webhook") {
      const sig = req.headers["stripe-signature"] || "";
      const rawBody = await readRawBody(req);
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

      if (!webhookSecret) {
        console.error("STRIPE_WEBHOOK_SECRET not set");
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Webhook secret not configured" }));
        return;
      }

      if (!verifyStripeSig(rawBody, sig, webhookSecret)) {
        console.error("Webhook signature verification failed");
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Invalid signature" }));
        return;
      }

      let event: any;
      try { event = JSON.parse(rawBody); }
      catch { res.statusCode = 400; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ error: "Invalid JSON" })); return; }

      console.log(`[stripe webhook] ${event.type} id=${event.id}`);

      try {
        if (event.type === "checkout.session.completed") {
          const session = event.data.object;
          const meta = session.metadata || {};
          const aid = meta.account_id;
          const sid = meta.subscription_id;
          const planSlug = meta.plan_slug || "back-and-forth";
          const billingCycle = meta.billing_cycle || "weekly";

          if (aid && sid) {
            // Update account: set customer role + stripe customer ID
            if (session.customer) {
              await sql`UPDATE accounts SET role = 'customer', stripe_customer_id = ${String(session.customer)} WHERE id = ${aid}::uuid AND (role IS NULL OR role = '')`;
            }

            // Update subscription to active
            const realSubId = typeof session.subscription === "string" ? session.subscription : session.id;
            await sql`
              UPDATE subscriptions SET status = 'active', stripe_subscription_id = ${String(realSubId)}
              WHERE id = ${sid}::uuid
            `;

            // Get amount from plan
            const plans = await sql`SELECT weekly_price, monthly_price FROM plans WHERE slug = ${planSlug}`;
            const amountCents = plans.length > 0
              ? (billingCycle === "weekly" ? (plans[0] as any).weekly_price : (plans[0] as any).monthly_price)
              : 1500;

            // Create paid invoice
            const today = new Date().toISOString().slice(0, 10);
            const periodEnd = new Date(Date.now() + (billingCycle === "weekly" ? 7 : 30) * 86400000).toISOString().slice(0, 10);
            await sql`
              INSERT INTO invoices (subscription_id, account_id, amount_cents, currency, status, payment_method, stripe_invoice_id, paid_at, due_date, period_start, period_end)
              VALUES (${sid}::uuid, ${aid}::uuid, ${amountCents}, 'usd', 'paid', 'stripe', ${session.id}, now(), ${today}::date, ${today}::date, ${periodEnd}::date)
              ON CONFLICT DO NOTHING
            `;

            console.log(`[stripe webhook] Payment recorded: account=${aid} sub=${sid} amount=${amountCents}c`);
          }
        } else if (event.type === "customer.subscription.deleted") {
          const sub = event.data.object;
          await sql`UPDATE subscriptions SET status = 'cancelled', cancelled_at = now() WHERE stripe_subscription_id = ${sub.id}`;
        } else {
          console.log(`[stripe webhook] Unhandled: ${event.type}`);
        }
      } catch (dbErr: any) {
        console.error(`[stripe webhook] DB error:`, dbErr.message);
      }

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ received: true }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // MANUAL PAYMENT RECORDING (Cash App, Venmo, Zelle, check, cash)
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/admin/record-payment") {
      const adminId = await requireAdmin(req, res, sql);
      if (!adminId) return;
      const { subscription_id, account_id, amount_cents, payment_method, notes } = data;
      if (!subscription_id || !account_id) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "subscription_id and account_id required" }));
        return;
      }

      const subRows = await sql`SELECT plan_id, billing_cycle FROM subscriptions WHERE id = ${subscription_id}::uuid`;
      if (subRows.length === 0) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Subscription not found." }));
        return;
      }

      // Auto-calculate amount from plan if not provided
      let finalAmount = parseInt(amount_cents) || 0;
      if (!finalAmount) {
        const plans = await sql`SELECT weekly_price, monthly_price FROM plans WHERE id = ${(subRows[0] as any).plan_id}`;
        if (plans.length > 0) {
          finalAmount = (subRows[0] as any).billing_cycle === "weekly" ? (plans[0] as any).weekly_price : (plans[0] as any).monthly_price;
        }
      }
      if (finalAmount <= 0) finalAmount = 1500;

      const method = payment_method || "other";

      // Activate subscription
      await sql`UPDATE subscriptions SET status = 'active' WHERE id = ${subscription_id}::uuid`;

      // Ensure account has customer role
      await sql`UPDATE accounts SET role = 'customer' WHERE id = ${account_id}::uuid AND (role IS NULL OR role = '')`;

      // Create paid invoice
      const today = new Date().toISOString().slice(0, 10);
      const periodEnd = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      await sql`
        INSERT INTO invoices (subscription_id, account_id, amount_cents, currency, status, payment_method, notes, paid_at, due_date, period_start, period_end)
        VALUES (${subscription_id}::uuid, ${account_id}::uuid, ${finalAmount}, 'usd', 'paid', ${method}, ${notes || 'Manual payment recorded by admin'}, now(), ${today}::date, ${today}::date, ${periodEnd}::date)
      `;

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, message: `Payment recorded via ${method} for $${(finalAmount / 100).toFixed(2)}` }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // MANUAL PAYMENT RECORDING BY EMAIL (admin UI convenience)
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/admin/record-payment-by-email") {
      const adminId = await requireAdmin(req, res, sql);
      if (!adminId) return;
      const { email, amount_cents, payment_method, notes } = data;
      if (!email || !amount_cents) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "email and amount_cents required" }));
        return;
      }

      // Find account by email
      const accts = await sql`SELECT id FROM accounts WHERE email = ${email}`;
      if (accts.length === 0) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Account not found for that email." }));
        return;
      }
      const accountId = (accts[0] as any).id;

      // Find subscription for this account (pending_payment or existing)
      const subRows = await sql`SELECT id, plan_id, billing_cycle FROM subscriptions WHERE account_id = ${accountId} ORDER BY created_at DESC LIMIT 1`;
      if (subRows.length === 0) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "No subscription found for that account." }));
        return;
      }
      const subscriptionId = (subRows[0] as any).id;

      const finalAmount = parseInt(amount_cents) || 1500;
      const method = payment_method || "other";

      // Activate subscription
      await sql`UPDATE subscriptions SET status = 'active' WHERE id = ${subscriptionId}::uuid`;

      // Ensure account has customer role
      await sql`UPDATE accounts SET role = 'customer' WHERE id = ${accountId}::uuid AND (role IS NULL OR role = '')`;

      // Create paid invoice
      const today = new Date().toISOString().slice(0, 10);
      const periodEnd = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      await sql`
        INSERT INTO invoices (subscription_id, account_id, amount_cents, currency, status, payment_method, notes, paid_at, due_date, period_start, period_end)
        VALUES (${subscriptionId}::uuid, ${accountId}::uuid, ${finalAmount}, 'usd', 'paid', ${method}, ${notes || 'Manual payment recorded by admin'}, now(), ${today}::date, ${today}::date, ${periodEnd}::date)
      `;

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, message: `Payment recorded via ${method} for $${(finalAmount / 100).toFixed(2)}` }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // ADMIN DASHBOARD
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/admin/dashboard") {
      const adminId = await requireAdmin(req, res, sql);
      if (!adminId) return;
      const today = new Date().toISOString().slice(0, 10);
      const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      const monthStart = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

      const [totalCust, activePaid, trial, runners, allRevenue, todayRev, weekRev, monthRev, recentPayments, revenueChart, recent] = await Promise.all([
        sql`SELECT COUNT(*)::int as c FROM accounts WHERE role = 'customer'`,
        sql`SELECT COUNT(DISTINCT a.id)::int as c FROM accounts a JOIN subscriptions s ON s.account_id = a.id WHERE s.status = 'active'`,
        sql`SELECT COUNT(*)::int as c FROM subscriptions WHERE status = 'pending_payment'`,
        sql`SELECT COUNT(*)::int as c FROM runners WHERE status = 'active'`,
        sql`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid'`,
        sql`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date = ${today}::date`,
        sql`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date`,
        sql`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${monthStart}::date`,
        sql`SELECT inv.amount_cents, inv.payment_method, inv.paid_at, a.name as customer_name, a.email, pl.name as plan_name
            FROM invoices inv JOIN accounts a ON a.id = inv.account_id
            LEFT JOIN subscriptions sub ON sub.id = inv.subscription_id
            LEFT JOIN plans pl ON pl.id = sub.plan_id
            WHERE inv.status = 'paid' ORDER BY inv.paid_at DESC LIMIT 10`,
        sql`SELECT paid_at::date as day, COALESCE(SUM(amount_cents), 0)::int as revenue
            FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date
            GROUP BY paid_at::date ORDER BY day`,
        sql`SELECT a.name, a.email, a.created_at, p.name as plan, s.status
            FROM accounts a LEFT JOIN subscriptions s ON s.account_id = a.id
            LEFT JOIN plans p ON s.plan_id = p.id
            WHERE a.role = 'customer' ORDER BY a.created_at DESC LIMIT 10`,
      ]);

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({
        ok: true,
        kpis: {
          totalCustomers: totalCust[0].c,
          activePaid: activePaid[0].c,
          activeTrials: trial[0].c,
          activeRunners: runners[0].c,
          routesToday: 0, routesCompleted: 0, missedStops: 0,
          satisfaction: 100, payrollPending: 0,
          todayRevenue: todayRev[0].total,
          weekRevenue: weekRev[0].total,
          monthRevenue: monthRev[0].total,
          totalRevenue: allRevenue[0].total,
          revenueChart: revenueChart.length > 0
            ? revenueChart.map((r: any) => ({ day: String(r.day).slice(5), revenue: r.revenue }))
            : [{ day: "Mon", revenue: 0 }, { day: "Tue", revenue: 0 }, { day: "Wed", revenue: 0 }, { day: "Thu", revenue: 0 }, { day: "Fri", revenue: 0 }, { day: "Sat", revenue: 0 }, { day: "Sun", revenue: 0 }],
          routeChart: [],
        },
        segments: [
          { name: "Active Paid", count: activePaid[0].c, revenue: allRevenue[0].total },
          { name: "Trials / Pending", count: trial[0].c, revenue: 0 },
        ],
        recentPayments: recentPayments.map((p: any) => ({
          customer: p.customer_name || p.email,
          amount: p.amount_cents,
          method: p.payment_method || "stripe",
          date: p.paid_at ? String(p.paid_at).slice(0, 10) : null,
          plan: p.plan_name || "\u2014",
        })),
        accounts: recent.map((a: any) => ({
          name: a.name, email: a.email,
          created_at: a.created_at,
          plan: a.plan || "none",
          status: a.status || "pending",
        })),
        tickets: [],
      }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // RUNNER SIGN IN
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/auth/runner/signin") {
      const rows = await sql`SELECT id, name, email, password_hash, status FROM runners WHERE email = ${data.email}`;
      if (rows.length === 0) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Invalid email or password." }));
        return;
      }
      const runner = rows[0] as any;
      if (!verifyPassword(data.password, runner.password_hash)) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Invalid email or password." }));
        return;
      }
      if (runner.status === "suspended") {
        res.statusCode = 403;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Account suspended." }));
        return;
      }
      const token = randomBytes(48).toString("hex");
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, runner: { id: runner.id, name: runner.name, email: runner.email, status: runner.status }, token }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // RUNNER SIGN UP
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/auth/runner/signup") {
      const runner = await sql`
        INSERT INTO runners (name, email, phone, password_hash, status, on_duty)
        VALUES (${data.name}, ${data.email}, ${data.phone || ""}, ${hashPassword(data.password)}, 'active', false)
        ON CONFLICT (email) DO NOTHING
        RETURNING id, name, email, status
      `;
      if (runner.length === 0) {
        res.statusCode = 409;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Email already exists." }));
        return;
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, runner: runner[0] }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // ROUTE DATA FOR DISPATCH & RUNNER
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/routes/today") {
      const todayStr = new Date().toISOString().slice(0, 10);
      const routes = await sql`SELECT r.id, r.name, r.status, r.date FROM routes r WHERE r.date = ${todayStr}::date AND r.status != 'completed' ORDER BY r.created_at DESC LIMIT 1`;
      let route = null;
      if (routes.length > 0) {
        route = routes[0];
        const stops = await sql`SELECT s.id, s.street_address, s.city, s.state, s.sequence_order, s.status, s.notes, p.gate_code FROM stops s LEFT JOIN properties p ON s.property_id = p.id WHERE s.route_id = ${route.id} ORDER BY s.sequence_order`;
        route.stops = stops;
      }
      const props = await sql`SELECT p.id, p.street_address, p.city, p.state, p.gate_code, p.can_location, a.name as customer, s.garbage_day, s.recycling_day FROM properties p JOIN accounts a ON p.account_id = a.id LEFT JOIN schedules s ON s.property_id = p.id WHERE a.role = 'customer' ORDER BY a.name`;
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, route, availableStops: props }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // CREATE ROUTE
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/routes/create" && req.method === "POST") {
      const route = await sql`INSERT INTO routes (name, date, status) VALUES (${data.name || 'Daily Route'}, ${data.date || new Date().toISOString().slice(0, 10)}::date, 'active') RETURNING id, name, date, status`;
      let seq = 1;
      for (const stop of (data.stops || [])) {
        await sql`INSERT INTO stops (route_id, property_id, street_address, city, state, sequence_order, status, notes) VALUES (${route[0].id}, ${stop.property_id || null}, ${stop.street_address}, ${stop.city}, ${stop.state}, ${seq++}, 'pending', ${stop.notes || null})`;
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, route: route[0] }));
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // CUSTOMER DASHBOARD
    // ═══════════════════════════════════════════════════════════════
    if (action === "/api/customer/dashboard") {
      const token = (req.headers.authorization || "").replace("Bearer ", "");
      if (!token) { res.statusCode = 401; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ ok: false, error: "No token" })); return; }
      const sessions = await sql`SELECT account_id FROM sessions WHERE token = ${token} AND expires_at > ${new Date().toISOString()}`;
      if (sessions.length === 0) { res.statusCode = 401; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ ok: false, error: "Invalid session" })); return; }
      const accountId = sessions[0].account_id;
      const acct = await sql`SELECT id, name, email, role, created_at FROM accounts WHERE id = ${accountId}`;
      if (acct.length === 0) { res.statusCode = 404; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ ok: false })); return; }
      const a = acct[0];
      const subs = await sql`SELECT p.name as plan, s.status, s.trial_end, s.current_period_end, s.stripe_subscription_id FROM subscriptions s JOIN plans p ON s.plan_id = p.id WHERE s.account_id = ${accountId} ORDER BY s.created_at DESC LIMIT 1`;
      const props = await sql`SELECT p.id, p.street_address, p.city, p.state, p.zip_code, p.gate_code, p.can_location, p.is_primary, s.garbage_day, s.recycling_day FROM properties p LEFT JOIN schedules s ON s.property_id = p.id WHERE p.account_id = ${accountId} ORDER BY p.is_primary DESC`;
      const recentServices = await sql`SELECT serv.id, serv.completed_at, serv.status, serv.notes, sp.photo_url FROM services serv LEFT JOIN service_photos sp ON sp.service_id = serv.id WHERE serv.property_id IN (SELECT id FROM properties WHERE account_id = ${accountId}) ORDER BY serv.completed_at DESC LIMIT 5`;
      const invoices = await sql`SELECT id, amount_cents, status, payment_method, paid_at, due_date FROM invoices WHERE account_id = ${accountId} ORDER BY created_at DESC LIMIT 10`;

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({
        ok: true,
        account: { id: a.id, name: a.name, email: a.email, role: a.role, created_at: a.created_at },
        subscription: subs.length > 0 ? subs[0] : null,
        properties: props,
        recentServices,
        invoices: invoices.map((inv: any) => ({ ...inv, paid_at: inv.paid_at ? String(inv.paid_at) : null, due_date: String(inv.due_date) })),
      }));
      return;
    }

    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "Not found" }));
  } catch (err: any) {
    console.error("auth handler error:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: err.message || "Server error" }));
  }
}
