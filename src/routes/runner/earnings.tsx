import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getRunnerEarnings = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const now = new Date();
    const weekStart = new Date(now.getTime() - now.getDay() * 86400000).toISOString().slice(0, 10);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const [weekEarnings, monthEarnings, totalData, payments, weeklyData] = await Promise.all([
      db`SELECT COALESCE(SUM(earnings), 0)::int as total FROM routes WHERE runner_id = ${data.runner_id} AND date >= ${weekStart}::date AND status = 'completed'`,
      db`SELECT COALESCE(SUM(earnings), 0)::int as total FROM routes WHERE runner_id = ${data.runner_id} AND date >= ${monthStart}::date AND status = 'completed'`,
      db`SELECT COALESCE(SUM(earnings), 0)::int as total_earnings, COUNT(*)::int as total_routes FROM routes WHERE runner_id = ${data.runner_id} AND status = 'completed'`,
      db`SELECT * FROM runner_payments WHERE runner_id = ${data.runner_id} ORDER BY payment_date DESC NULLS LAST LIMIT 10`,
      db`SELECT date, COALESCE(SUM(earnings), 0)::int as amount FROM routes WHERE runner_id = ${data.runner_id} AND date >= ${weekStart}::date AND status = 'completed' GROUP BY date ORDER BY date`,
    ]);
    const bonuses = await db`SELECT COALESCE(SUM(bonus), 0)::int as total FROM runner_payments WHERE runner_id = ${data.runner_id} AND status = 'paid'`;
    return {
      week: weekEarnings[0].total, month: monthEarnings[0].total, total: totalData[0].total_earnings, total_routes: totalData[0].total_routes, bonuses: bonuses[0].total,
      payments: payments.map((p: any) => ({ ...p, payment_date: p.payment_date ? String(p.payment_date) : null, created_at: String(p.created_at) })),
      weekly_chart: weeklyData.map((w: any) => ({ day: String(w.date).slice(5), amount: w.amount })),
    };
  });

export const Route = createFileRoute("/runner/earnings")({
  component: RunnerEarnings,
});

function formatCents(c: number) { return `$${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }

function RunnerEarnings() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
    if (runner.id) {
      getRunnerEarnings({ data: { runner_id: runner.id } })
        .then(setData)
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) return <div className="py-12 text-center text-slate-400">Loading earnings...</div>;

  const earnings = data || { week: 0, month: 0, total: 0, bonuses: 0, payments: [], weekly_chart: [] };

  const weeklyChart = earnings.weekly_chart.length > 0
    ? earnings.weekly_chart
    : [{ day: "Mon", amount: 0 }, { day: "Tue", amount: 0 }, { day: "Wed", amount: 0 }, { day: "Thu", amount: 0 }, { day: "Fri", amount: 0 }, { day: "Sat", amount: 0 }, { day: "Sun", amount: 0 }];

  const maxAmount = Math.max(...weeklyChart.map((d: any) => d.amount), 1);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "This Week", value: formatCents(earnings.week), icon: "📅" },
          { label: "This Month", value: formatCents(earnings.month), icon: "📊" },
          { label: "Total Earnings", value: formatCents(earnings.total), icon: "💰" },
          { label: "Bonuses", value: formatCents(earnings.bonuses), icon: "🎯" },
        ].map((s) => (
          <div key={s.label} className="card">
            <span className="text-lg">{s.icon}</span>
            <p className="mt-2 text-xl font-bold text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Weekly Chart */}
      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-4">This Week's Earnings</h3>
        <div className="flex items-end justify-between h-32 gap-2">
          {weeklyChart.map((d: any) => (
            <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs font-medium text-slate-700">{formatCents(d.amount)}</span>
              <div
                className="w-full rounded-t-lg bg-emerald-500 transition-all"
                style={{ height: `${(d.amount / maxAmount) * 100}%`, minHeight: d.amount > 0 ? '4px' : '0' }}
              />
              <span className="text-xs text-slate-400">{d.day}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Payment History */}
      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-4">Payment History</h3>
        <div className="space-y-2">
          {earnings.payments.length > 0 ? earnings.payments.map((p: any) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
              <div>
                <p className="text-sm font-medium text-slate-900">{formatCents(p.amount + (p.bonus || 0))}</p>
                <p className="text-xs text-slate-500">{p.payment_date ? new Date(p.payment_date).toLocaleDateString() : "Pending"}</p>
              </div>
              <span className={p.status === "paid" ? "badge-green" : "badge-amber"}>
                {p.status === "paid" ? "Paid" : p.status === "processing" ? "Processing" : "Pending"}
              </span>
            </div>
          )) : (
            <p className="text-sm text-slate-400 text-center py-4">No payments yet — complete routes to earn!</p>
          )}
        </div>
      </div>

      {/* Payment Method */}
      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-3">Payment Method</h3>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
          <span className="text-xl">🏦</span>
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-900">Direct Deposit</p>
            <p className="text-xs text-slate-500">Add bank details in settings</p>
          </div>
          <button className="text-xs font-medium text-emerald-600">Edit</button>
        </div>
      </div>
    </div>
  );
}
