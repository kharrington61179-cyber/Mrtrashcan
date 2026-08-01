import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { useState, useEffect } from "react";

// ─── Inline server functions ──────────────────────────────────

const getFinanceData = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = sql();

    const today = new Date().toISOString().slice(0, 10);
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const monthStart = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

    const [todayRev, weekRev, monthRev, pending, invoices, revenueChart, paymentMethods] = await Promise.all([
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date = ${today}::date`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date >= ${monthStart}::date`,
      db`SELECT COUNT(*)::int as cnt, COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'pending'`,
      db`SELECT inv.*, a.name as account_name, a.email as account_email, pl.name as plan_name
          FROM invoices inv
          JOIN accounts a ON a.id = inv.account_id
          LEFT JOIN subscriptions sub ON sub.id = inv.subscription_id
          LEFT JOIN plans pl ON pl.id = sub.plan_id
          ORDER BY inv.created_at DESC LIMIT 50`,
      db`SELECT paid_at::date as day, COALESCE(SUM(amount_cents), 0)::int as revenue
          FROM invoices WHERE status = 'paid' AND paid_at::date >= ${weekStart}::date
          GROUP BY paid_at::date ORDER BY day`,
      db`SELECT payment_method, COUNT(*)::int as count, COALESCE(SUM(amount_cents), 0)::int as total
          FROM invoices WHERE status = 'paid' AND payment_method IS NOT NULL
          GROUP BY payment_method ORDER BY total DESC`,
    ]);

    return {
      todayRevenue: todayRev[0].total,
      weekRevenue: weekRev[0].total,
      monthRevenue: monthRev[0].total,
      pendingCount: pending[0].cnt,
      pendingTotal: pending[0].total,
      revenueChart: revenueChart.map((r: any) => ({ day: String(r.day).slice(5), revenue: r.revenue })),
      paymentMethods: paymentMethods.map((p: any) => ({ method: p.payment_method, count: p.count, total: p.total })),
      invoices: invoices.map((r: any) => ({
        ...r, created_at: String(r.created_at), due_date: String(r.due_date),
        period_start: String(r.period_start), period_end: String(r.period_end),
        paid_at: r.paid_at ? String(r.paid_at) : null,
      })),
    };
  });

const recordPayment = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;
    subscription_id: string;
    amount_cents: number;
    payment_method: string;
    notes?: string;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const periodStart = new Date().toISOString().slice(0, 10);
    const periodEnd = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const dueDate = new Date().toISOString().slice(0, 10);

    await db`
      INSERT INTO invoices (subscription_id, account_id, amount_cents, currency, status, due_date, period_start, period_end, payment_method, notes, paid_at)
      VALUES (${data.subscription_id}::uuid, ${data.account_id}::uuid, ${data.amount_cents}, 'usd', 'paid', ${dueDate}::date, ${periodStart}::date, ${periodEnd}::date, ${data.payment_method}, ${data.notes || null}, now())
    `;
    return { ok: true };
  });

// ─── Page component ───────────────────────────────────────────

export const Route = createFileRoute("/admin/finance/")({
  component: FinancePage,
});

function FinancePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    account_id: "", subscription_id: "", amount_cents: 0, payment_method: "cashapp", notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");

  const loadData = async () => {
    setLoading(true);
    try { setData(await getFinanceData()); } catch (e) { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg("");
    try {
      await recordPayment({ data: form });
      setMsg("Payment recorded successfully!");
      setShowForm(false);
      setForm({ account_id: "", subscription_id: "", amount_cents: 0, payment_method: "cashapp", notes: "" });
      loadData();
    } catch (err: any) {
      setMsg("Error: " + (err.message || "Unknown error"));
    }
    setSubmitting(false);
  };

  const fmtCents = (c: number) => `$${(c / 100).toFixed(2)}`;

  if (loading) return <div className="card"><p className="text-slate-500">Loading...</p></div>;
  if (!data) return <div className="card"><p className="text-slate-500">Could not load data.</p></div>;

  return (
    <div className="space-y-6">
      {/* Revenue Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Today's Revenue</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{fmtCents(data.todayRevenue)}</p>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">This Week</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{fmtCents(data.weekRevenue)}</p>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">This Month</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{fmtCents(data.monthRevenue)}</p>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pending</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{fmtCents(data.pendingTotal)}</p>
          <p className="text-xs text-slate-400">{data.pendingCount} invoices</p>
        </div>
      </div>

      {/* 7-Day Chart */}
      <div className="card">
        <h3 className="font-semibold text-slate-900">Revenue — Last 7 Days</h3>
        <div className="mt-3 flex items-end gap-2 h-32">
          {data.revenueChart.map((d: any, i: number) => {
            const maxRev = Math.max(...data.revenueChart.map((r: any) => r.revenue), 1);
            const height = Math.max(4, (d.revenue / maxRev) * 100);
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] text-slate-500">${(d.revenue / 100).toFixed(0)}</span>
                <div className="w-full bg-emerald-500 rounded-t" style={{ height: `${height}%` }} />
                <span className="text-[10px] text-slate-400">{d.day}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment Methods */}
      {data.paymentMethods.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-slate-900">Payment Methods</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {data.paymentMethods.map((pm: any) => (
              <div key={pm.method} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-semibold capitalize text-slate-700">{pm.method}</p>
                <p className="text-xs text-slate-500">{pm.count} payments · {fmtCents(pm.total)}</p>
              </div>
            ))}
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-3 flex items-center justify-center">
              <p className="text-xs text-slate-400">{data.paymentMethods.length === 0 ? "No payments yet" : "+ Stripe"}</p>
            </div>
          </div>
        </div>
      )}

      {/* Manual Payment Entry */}
      <div className="card">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Record Manual Payment</h3>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary text-sm px-3 py-1.5">
            {showForm ? "Cancel" : "+ Record Payment"}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">For Cash App, Venmo, Zelle, check, or cash payments received outside Stripe.</p>

        {msg && (
          <div className={`mt-3 rounded-lg p-3 text-sm ${msg.includes("Error") ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
            {msg}
          </div>
        )}

        {showForm && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Account ID</label>
                <input type="text" className="input-field text-sm" required
                  value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })}
                  placeholder="UUID from accounts table" />
              </div>
              <div>
                <label className="label">Subscription ID</label>
                <input type="text" className="input-field text-sm" required
                  value={form.subscription_id} onChange={(e) => setForm({ ...form, subscription_id: e.target.value })}
                  placeholder="UUID from subscriptions table" />
              </div>
              <div>
                <label className="label">Amount (cents)</label>
                <input type="number" className="input-field text-sm" required min={1}
                  value={form.amount_cents || ""} onChange={(e) => setForm({ ...form, amount_cents: parseInt(e.target.value) || 0 })}
                  placeholder="e.g. 1500 = $15.00" />
              </div>
              <div>
                <label className="label">Payment Method</label>
                <select className="input-field text-sm" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                  <option value="cashapp">Cash App</option>
                  <option value="venmo">Venmo</option>
                  <option value="zelle">Zelle</option>
                  <option value="check">Check</option>
                  <option value="cash">Cash</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Notes</label>
                <input type="text" className="input-field text-sm"
                  value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="e.g. Venmo @johndoe, check #1234" />
              </div>
            </div>
            <button type="submit" disabled={submitting} className="btn-primary text-sm w-full">
              {submitting ? "Recording..." : "Record Payment"}
            </button>
          </form>
        )}
      </div>

      {/* Invoice Table */}
      <div className="card overflow-x-auto">
        <h3 className="font-semibold text-slate-900">Recent Invoices</h3>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left">
              <th className="py-2 pr-3 font-medium text-slate-500">Customer</th>
              <th className="py-2 pr-3 font-medium text-slate-500">Plan</th>
              <th className="py-2 pr-3 font-medium text-slate-500">Amount</th>
              <th className="py-2 pr-3 font-medium text-slate-500">Method</th>
              <th className="py-2 pr-3 font-medium text-slate-500">Status</th>
              <th className="py-2 font-medium text-slate-500">Date</th>
            </tr>
          </thead>
          <tbody>
            {data.invoices.map((inv: any) => (
              <tr key={inv.id} className="border-b border-slate-100">
                <td className="py-2 pr-3">
                  <p className="font-medium text-slate-900 text-xs">{inv.account_name || inv.account_email}</p>
                  <p className="text-[10px] text-slate-400">{inv.id.slice(0, 8)}...</p>
                </td>
                <td className="py-2 pr-3 text-xs text-slate-600">{inv.plan_name || "—"}</td>
                <td className="py-2 pr-3 font-medium text-slate-900 text-xs">{fmtCents(inv.amount_cents)}</td>
                <td className="py-2 pr-3 text-xs text-slate-500 capitalize">{inv.payment_method || (inv.stripe_invoice_id ? "Stripe" : "—")}</td>
                <td className="py-2 pr-3">
                  <span className={`badge text-[10px] ${
                    inv.status === "paid" ? "badge-green" : inv.status === "pending" ? "badge-amber" : inv.status === "failed" ? "badge-red" : "badge-slate"
                  }`}>
                    {inv.status}
                  </span>
                </td>
                <td className="py-2 text-[10px] text-slate-400 whitespace-nowrap">{inv.paid_at ? inv.paid_at.slice(0, 10) : inv.due_date}</td>
              </tr>
            ))}
            {data.invoices.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-400">No invoices yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
