import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

function formatCents(c: number) { return `${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }

function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then(r => r.json())
      .then(d => { if (d.ok) setData(d); else setError(true); })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><p className="text-slate-500">Loading dashboard...</p></div>;
  }

  if (error || !data) {
    return <div className="flex items-center justify-center py-20"><div className="text-center"><p className="text-red-500 font-medium">Failed to load dashboard.</p><button onClick={() => location.reload()} className="mt-4 text-sm text-emerald-600 underline">Retry</button></div></div>;
  }

  const kpis = data.kpis;
  const segments = data.segments || [];
  const tickets = data.tickets || [];
  const accounts = data.accounts || [];

  const kpiCards = [
    { label: "Total Customers", value: kpis.totalCustomers, icon: "👥", color: "from-blue-500 to-blue-600" },
    { label: "Active Customers", value: kpis.activeCustomers, icon: "✅", color: "from-emerald-500 to-emerald-600" },
    { label: "Active Runners", value: kpis.activeRunners, icon: "🏃", color: "from-violet-500 to-violet-600" },
    { label: "Routes Today", value: kpis.routesToday, icon: "🗺️", color: "from-amber-500 to-amber-600" },
    { label: "Routes Completed", value: kpis.routesCompleted, icon: "✔️", color: "from-teal-500 to-teal-600" },
    { label: "Missed Stops", value: kpis.missedStops, icon: "⚠️", color: kpis.missedStops > 0 ? "from-red-500 to-red-600" : "from-slate-400 to-slate-500" },
    { label: "Satisfaction", value: `${kpis.satisfaction}%`, icon: "⭐", color: "from-yellow-500 to-yellow-600" },
    { label: "Payroll Pending", value: formatCents(kpis.payrollPending), icon: "💳", color: "from-pink-500 to-pink-600" },
  ];

  const revenueCards = [
    { label: "Today", value: formatCents(kpis.todayRevenue), trend: "" },
    { label: "This Week", value: formatCents(kpis.weekRevenue), trend: "" },
    { label: "This Month", value: formatCents(kpis.monthRevenue), trend: "" },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {kpiCards.map((k) => (
          <div key={k.label} className={`rounded-2xl bg-gradient-to-br ${k.color} p-4 text-white shadow-lg`}>
            <span className="text-lg opacity-80">{k.icon}</span>
            <p className="mt-2 text-2xl font-bold">{k.value}</p>
            <p className="text-xs opacity-80">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Revenue Row */}
      <div className="grid grid-cols-3 gap-3">
        {revenueCards.map((r) => (
          <div key={r.label} className="card text-center">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{r.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{r.value}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue Trend */}
        <div className="card">
          <h3 className="font-semibold text-slate-900 mb-4">Revenue Trend (7 days)</h3>
          <div className="flex items-end gap-1 h-40">
            {kpis.revenueChart.map((d: any) => {
              const maxRev = Math.max(...kpis.revenueChart.map((x: any) => x.revenue), 1);
              const h = (d.revenue / maxRev) * 100;
              return (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-medium text-slate-600">{formatCents(d.revenue)}</span>
                  <div className="w-full rounded-t-lg bg-emerald-500 transition-all" style={{ height: `${Math.max(h, 4)}%` }} />
                  <span className="text-xs text-slate-400">{d.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Route Completion Rate */}
        <div className="card">
          <h3 className="font-semibold text-slate-900 mb-4">Route Completion Rate (7 days)</h3>
          <div className="space-y-3">
            {kpis.routeChart.map((d: any) => (
              <div key={d.date} className="flex items-center gap-3">
                <span className="text-xs font-medium text-slate-500 w-10">{d.date}</span>
                <div className="flex-1 h-6 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all flex items-center justify-end pr-2 text-xs font-bold text-white ${d.rate >= 90 ? 'bg-emerald-500' : d.rate >= 70 ? 'bg-amber-500' : 'bg-red-500'}`}
                    style={{ width: `${d.rate}%` }}
                  >
                    {d.rate}%
                  </div>
                </div>
                <span className="text-xs text-slate-400">{d.completed}/{d.total}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Customer Segments */}
      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-4">Customer Segments</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left">
                <th className="pb-3 font-medium text-slate-500">Segment</th>
                <th className="pb-3 font-medium text-slate-500 text-right">Customers</th>
                <th className="pb-3 font-medium text-slate-500 text-right">Revenue</th>
                <th className="pb-3 font-medium text-slate-500 text-right">% of Total</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((s: any) => {
                const totalRev = segments.reduce((sum: number, x: any) => sum + x.revenue, 0) || 1;
                return (
                  <tr key={s.name} className="border-b border-slate-100">
                    <td className="py-3 font-medium text-slate-900">{s.name}</td>
                    <td className="py-3 text-right text-slate-700">{s.count}</td>
                    <td className="py-3 text-right text-slate-700">{formatCents(s.revenue)}</td>
                    <td className="py-3 text-right text-slate-500">{Math.round((s.revenue / totalRev) * 100)}%</td>
                  </tr>
                );
              })}
              {segments.length === 0 && (
                <tr><td colSpan={4} className="py-6 text-center text-slate-400">No segment data yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two-column: Support Tickets + Recent Signups */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="font-semibold text-slate-900 mb-4">Support Tickets</h3>
          <div className="space-y-3">
            {tickets.slice(0, 5).map((t: any) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{t.subject}</p>
                  <p className="text-xs text-slate-500">{t.customer_name} • {new Date(t.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`badge-${t.status === 'open' ? 'amber' : t.status === 'resolved' ? 'green' : 'blue'}`}>{t.status}</span>
              </div>
            ))}
            {tickets.length === 0 && <p className="text-sm text-slate-400 text-center py-4">No open tickets</p>}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold text-slate-900 mb-4">Recent Signups</h3>
          <div className="space-y-3">
            {accounts.slice(0, 5).map((a: any) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{a.name}</p>
                  <p className="text-xs text-slate-500">{a.email}</p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400">{new Date(a.created_at).toLocaleDateString()}</span>
                  <span className="ml-2 badge-blue text-xs">{a.role || 'customer'}</span>
                </div>
              </div>
            ))}
            {accounts.length === 0 && <p className="text-sm text-slate-400 text-center py-4">No recent signups</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
