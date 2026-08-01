import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

// ─── Admin Dashboard KPIs ─────────────────────────────────────

export const getAdminKPIs = createServerFn({ method: "GET" }).handler(async () => {
  const db = sql();

  const today = new Date().toISOString().slice(0, 10);
  const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const monthStart = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const [totalCustomers, activeCustomers, activeRunners, routesToday, routesCompleted,
    missedStops, todayRevenue, weekRevenue, monthRevenue, payrollPending,
    satisfaction] = await Promise.all([
    db`SELECT COUNT(*)::int as cnt FROM accounts WHERE role = 'customer' OR role IS NULL OR role = ''`,
    db`SELECT COUNT(DISTINCT a.id)::int as cnt FROM accounts a JOIN subscriptions s ON s.account_id = a.id WHERE s.status = 'active'`,
    db`SELECT COUNT(*)::int as cnt FROM runners WHERE status = 'active'`,
    db`SELECT COUNT(*)::int as cnt FROM routes WHERE date = ${today}::date`,
    db`SELECT COUNT(*)::int as cnt FROM routes WHERE status = 'completed' AND date = ${today}::date`,
    db`SELECT COUNT(*)::int as cnt FROM stops WHERE completed = false AND route_id IN (SELECT id FROM routes WHERE date = ${today}::date)`,
    db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date = ${today}::date`,
    db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date`,
    db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${monthStart}::date`,
    db`SELECT COALESCE(SUM(amount + bonus), 0)::int as total FROM runner_payments WHERE status = 'pending'`,
    db`SELECT COALESCE(AVG(rating), 5.0)::float as avg FROM runners`,
  ]);

  // Revenue chart data (last 7 days)
  const revenueChart = await db`
    SELECT paid_at::date as day, COALESCE(SUM(amount_cents), 0)::int as revenue
    FROM invoices
    WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date
    GROUP BY paid_at::date ORDER BY day
  `;

  // Route completion chart (last 7 days)
  const routeChart = await db`
    SELECT date, COUNT(*)::int as total, COUNT(*) FILTER (WHERE status = 'completed')::int as completed
    FROM routes
    WHERE date >= ${weekStart}::date
    GROUP BY date ORDER BY date
  `;

  return {
    totalCustomers: totalCustomers[0].cnt,
    activeCustomers: activeCustomers[0].cnt,
    activeRunners: activeRunners[0].cnt,
    routesToday: routesToday[0].cnt,
    routesCompleted: routesCompleted[0].cnt,
    missedStops: missedStops[0].cnt,
    todayRevenue: todayRevenue[0].total,
    weekRevenue: weekRevenue[0].total,
    monthRevenue: monthRevenue[0].total,
    payrollPending: payrollPending[0].total,
    customerSatisfaction: Math.round(satisfaction[0].avg * 10) / 10,
    revenueChart: revenueChart.map((r: any) => ({ day: String(r.day).slice(5), revenue: r.revenue })),
    routeChart: routeChart.map((r: any) => ({
      date: String(r.date).slice(5),
      total: r.total,
      completed: r.completed,
      rate: r.total > 0 ? Math.round((r.completed / r.total) * 100) : 0,
    })),
  };
});

// ─── Customer Segments ────────────────────────────────────────

export const getAdminSegments = createServerFn({ method: "GET" }).handler(async () => {
  const db = sql();

  // Segment breakdown using CASE logic
  const segments = await db`
    SELECT
      CASE
        WHEN pl.slug = 'apartment-valet' THEN 'Apartment Communities'
        WHEN p.relationship = 'rental' THEN 'Property Managers'
        WHEN p.relationship = 'vacation' THEN 'Property Managers'
        WHEN p.relationship = 'family' THEN 'Homeowners'
        WHEN p.relationship = 'self' AND pl.slug IN ('retrieval', 'back-and-forth') THEN 'Homeowners'
        WHEN p.relationship = 'other' THEN 'HOA Accounts'
        ELSE 'Homeowners'
      END as segment,
      COUNT(DISTINCT a.id)::int as customer_count,
      COALESCE(SUM(inv.amount_cents), 0)::int as revenue
    FROM accounts a
    JOIN properties p ON p.account_id = a.id
    LEFT JOIN subscriptions sub ON sub.property_id = p.id AND sub.status = 'active'
    LEFT JOIN plans pl ON pl.id = sub.plan_id
    LEFT JOIN invoices inv ON inv.account_id = a.id AND inv.status = 'paid'
    GROUP BY segment
    ORDER BY revenue DESC
  `;

  return segments;
});

// ─── Recent Support Tickets ───────────────────────────────────

export const getAdminTickets = createServerFn({ method: "GET" }).handler(async () => {
  const db = sql();
  const rows = await db`
    SELECT t.*, a.name as customer_name, a.email
    FROM support_tickets t
    JOIN accounts a ON a.id = t.account_id
    ORDER BY t.created_at DESC LIMIT 10
  `;
  return rows.map((r: any) => ({
    ...r,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
});

// ─── Recent Registrations ─────────────────────────────────────

export const getAdminRecentAccounts = createServerFn({ method: "GET" }).handler(async () => {
  const db = sql();
  const rows = await db`
    SELECT id, name, email, phone, role, created_at
    FROM accounts
    ORDER BY created_at DESC LIMIT 20
  `;
  return rows.map((r: any) => ({
    ...r,
    created_at: String(r.created_at),
  }));
});
