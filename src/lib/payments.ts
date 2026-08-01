import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

/**
 * Record a manual payment (Cash App, Venmo, check, cash, etc.)
 * Creates or updates an invoice + records payment.
 */
export const recordManualPayment = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;
    subscription_id: string;
    amount_cents: number;
    payment_method: string; // "cashapp" | "venmo" | "check" | "cash" | "zelle"
    currency?: string;
    notes?: string;
    period_start?: string; // ISO date
    period_end?: string;   // ISO date
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Default period: current billing cycle
    const periodStart = data.period_start || new Date().toISOString().slice(0, 10);
    const periodEnd = data.period_end || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const dueDate = new Date().toISOString().slice(0, 10);

    const result = await db`
      INSERT INTO invoices (
        subscription_id, account_id, amount_cents, currency,
        status, due_date, period_start, period_end, payment_method, notes, paid_at
      ) VALUES (
        ${data.subscription_id}::uuid, ${data.account_id}::uuid,
        ${data.amount_cents}, ${data.currency || "usd"},
        'paid', ${dueDate}::date, ${periodStart}::date, ${periodEnd}::date,
        ${data.payment_method}, ${data.notes || null},
        now()
      )
      RETURNING id
    `;

    return { ok: true, invoice_id: result[0].id };
  });

/**
 * Create a pending invoice (for Stripe flow or manual billing).
 */
export const createInvoice = createServerFn({ method: "POST" })
  .validator((d: {
    subscription_id: string;
    account_id: string;
    amount_cents: number;
    currency?: string;
    period_start?: string;
    period_end?: string;
    payment_method?: string;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const periodStart = data.period_start || new Date().toISOString().slice(0, 10);
    const periodEnd = data.period_end || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const dueDate = new Date().toISOString().slice(0, 10);

    const result = await db`
      INSERT INTO invoices (
        subscription_id, account_id, amount_cents, currency,
        status, due_date, period_start, period_end, payment_method
      ) VALUES (
        ${data.subscription_id}::uuid, ${data.account_id}::uuid,
        ${data.amount_cents}, ${data.currency || "usd"},
        'pending', ${dueDate}::date, ${periodStart}::date, ${periodEnd}::date,
        ${data.payment_method || null}
      )
      RETURNING id
    `;

    return { ok: true, invoice_id: result[0].id };
  });

/**
 * Get all invoices — admin view.
 */
export const getAllInvoices = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = sql();
    const rows = await db`
      SELECT inv.*, a.name as account_name, a.email as account_email,
             pl.name as plan_name
      FROM invoices inv
      JOIN accounts a ON a.id = inv.account_id
      LEFT JOIN subscriptions sub ON sub.id = inv.subscription_id
      LEFT JOIN plans pl ON pl.id = sub.plan_id
      ORDER BY inv.created_at DESC LIMIT 100
    `;
    return rows.map((r: any) => ({
      ...r,
      created_at: String(r.created_at),
      due_date: String(r.due_date),
      period_start: String(r.period_start),
      period_end: String(r.period_end),
      paid_at: r.paid_at ? String(r.paid_at) : null,
    }));
  });

/**
 * Get revenue summary for admin dashboard.
 */
export const getRevenueSummary = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = sql();

    const today = new Date().toISOString().slice(0, 10);
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const monthStart = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

    const [todayRev, weekRev, monthRev, paymentMethods, pendingPayments] = await Promise.all([
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date = ${today}::date`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${monthStart}::date`,
      db`SELECT payment_method, COUNT(*)::int as count, COALESCE(SUM(amount_cents), 0)::int as total
          FROM invoices WHERE status = 'paid' AND payment_method IS NOT NULL
          GROUP BY payment_method ORDER BY total DESC`,
      db`SELECT COUNT(*)::int as cnt, COALESCE(SUM(amount_cents), 0)::int as total
          FROM invoices WHERE status = 'pending'`,
    ]);

    // 7-day revenue chart
    const chart = await db`
      SELECT paid_at::date as day, COALESCE(SUM(amount_cents), 0)::int as revenue
      FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date
      GROUP BY paid_at::date ORDER BY day
    `;

    return {
      todayRevenue: todayRev[0].total,
      weekRevenue: weekRev[0].total,
      monthRevenue: monthRev[0].total,
      pendingCount: pendingPayments[0].cnt,
      pendingTotal: pendingPayments[0].total,
      paymentMethods: paymentMethods.map((p: any) => ({
        method: p.payment_method,
        count: p.count,
        total: p.total,
      })),
      revenueChart: chart.map((r: any) => ({
        day: String(r.day).slice(5),
        revenue: r.revenue,
      })),
    };
  });
