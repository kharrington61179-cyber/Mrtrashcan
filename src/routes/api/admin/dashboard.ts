import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getAdminDashboardData = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = sql();
    const today = new Date().toISOString().slice(0, 10);
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const monthStart = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

    const [
      totalCustomers, activeCustomers, activeRunners, routesToday, routesCompleted,
      missedStops, todayRevenue, weekRevenue, monthRevenue, payrollPending, satisfaction,
      revenueChart, routeChart,
    ] = await Promise.all([
      db`SELECT COUNT(*)::int as cnt FROM accounts`,
      db`SELECT COUNT(DISTINCT a.id)::int as cnt FROM accounts a JOIN subscriptions s ON s.account_id = a.id WHERE s.status IN ('active', 'trialing')`,
      db`SELECT COUNT(*)::int as cnt FROM runners WHERE status = 'active'`,
      db`SELECT COUNT(*)::int as cnt FROM routes WHERE date = ${today}::date`,
      db`SELECT COUNT(*)::int as cnt FROM routes WHERE status = 'completed' AND date = ${today}::date`,
      db`SELECT COUNT(*)::int as cnt FROM stops WHERE completed = false AND route_id IN (SELECT id FROM routes WHERE date = ${today}::date)`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date = ${today}::date`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${monthStart}::date`,
      db`SELECT COALESCE(SUM(amount + bonus), 0)::int as total FROM runner_payments WHERE status = 'pending'`,
      db`SELECT COALESCE(AVG(rating), 5.0)::float as avg FROM runners`,
      db`SELECT paid_at::date as day, COALESCE(SUM(amount_cents), 0)::int as revenue FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date GROUP BY paid_at::date ORDER BY day`,
      db`SELECT date, COUNT(*)::int as total, COUNT(*) FILTER (WHERE status = 'completed')::int as completed FROM routes WHERE date >= ${weekStart}::date GROUP BY date ORDER BY date`,
    ]);

    const segments = await db`
      SELECT
        CASE
          WHEN pl.slug = 'apartment-valet' THEN 'Apartment Communities'
          WHEN p.relationship IN ('rental', 'vacation') THEN 'Property Managers'
          WHEN p.relationship IN ('self', 'family') THEN 'Homeowners'
          WHEN p.relationship = 'other' THEN 'HOA Accounts'
          ELSE 'Homeowners'
        END as segment,
        COUNT(DISTINCT a.id)::int as customer_count,
        COALESCE(SUM(inv.amount_cents), 0)::int as revenue
      FROM accounts a
      JOIN properties p ON p.account_id = a.id
      LEFT JOIN subscriptions sub ON sub.property_id = p.id AND sub.status IN ('active', 'trialing')
      LEFT JOIN plans pl ON pl.id = sub.plan_id
      LEFT JOIN invoices inv ON inv.account_id = a.id AND inv.status = 'paid'
      GROUP BY segment ORDER BY revenue DESC
    `;

    const tickets = await db`
      SELECT t.*, a.name as customer_name, a.email
      FROM support_tickets t
      JOIN accounts a ON a.id = t.account_id
      ORDER BY t.created_at DESC LIMIT 10
    `;

    const accounts = await db`
      SELECT id, name, email, phone, created_at FROM accounts ORDER BY created_at DESC LIMIT 20
    `;

    return {
      ok: true,
      kpis: {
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
        satisfaction: Math.round(satisfaction[0].avg * 10) / 10,
        revenueChart: revenueChart.map((r: any) => ({ day: String(r.day).slice(5), revenue: r.revenue })),
        routeChart: routeChart.map((r: any) => ({
          date: String(r.date).slice(5), total: r.total, completed: r.completed,
          rate: r.total > 0 ? Math.round((r.completed / r.total) * 100) : 0,
        })),
      },
      segments: segments.map((s: any) => ({
        segment: s.segment, customer_count: s.customer_count, revenue: s.revenue,
      })),
      tickets: tickets.map((r: any) => ({
        ...r, created_at: String(r.created_at), updated_at: String(r.updated_at),
      })),
      accounts: accounts.map((r: any) => ({
        ...r, created_at: String(r.created_at),
      })),
    };
  });

export const Route = createFileRoute("/api/admin/dashboard")({
  component: () => null,
});

export async function GET() {
  try {
    const data = await getAdminDashboardData();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
