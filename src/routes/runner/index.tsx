import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getRunnerDashboard = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const today = new Date().toISOString().slice(0, 10);
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const todayRoute = await db`SELECT r.id, r.town, r.date, r.status, r.estimated_time, r.earnings, COUNT(s.id)::int as stops_count, COUNT(s.id) FILTER (WHERE s.completed = true)::int as completed FROM routes r LEFT JOIN stops s ON s.route_id = r.id WHERE r.runner_id = ${data.runner_id} AND r.date = ${today}::date GROUP BY r.id ORDER BY r.created_at DESC LIMIT 1`;
    const weekStats = await db`SELECT COUNT(r.id)::int as routes_this_week, COUNT(s.id) FILTER (WHERE s.completed = true)::int as stops_completed, COALESCE(SUM(r.earnings), 0)::int as earnings_this_week FROM routes r LEFT JOIN stops s ON s.route_id = r.id WHERE r.runner_id = ${data.runner_id} AND r.date >= ${weekStart}::date`;
    const recentStops = await db`SELECT s.id, s.address, s.completed_at, s.after_photo_url FROM stops s JOIN routes r ON r.id = s.route_id WHERE r.runner_id = ${data.runner_id} AND s.completed = true ORDER BY s.completed_at DESC LIMIT 5`;
    return {
      todayRoute: todayRoute.length > 0 ? { ...todayRoute[0], date: String(todayRoute[0].date), stops_count: todayRoute[0].stops_count, completed: todayRoute[0].completed } : null,
      weekStats: { routes_this_week: weekStats[0].routes_this_week, stops_completed: weekStats[0].stops_completed, earnings_this_week: weekStats[0].earnings_this_week },
      recentStops: recentStops.map((s: any) => ({ ...s, completed_at: s.completed_at ? String(s.completed_at) : null })),
    };
  });

export const Route = createFileRoute("/runner/")({
  component: RunnerDashboard,
});

function formatCents(c: number) { return `$${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }

function RunnerDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
    if (runner.id) {
      getRunnerDashboard({ data: { runner_id: runner.id } })
        .then(setData)
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) return <div className="py-12 text-center text-slate-400">Loading dashboard...</div>;

  const weekStats = data?.weekStats || { routes_this_week: 0, stops_completed: 0, earnings_this_week: 0 };
  const todayRoute = data?.todayRoute;
  const recentStops = data?.recentStops || [];
  const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");

  const stats = [
    { label: "Routes This Week", value: weekStats.routes_this_week.toString(), icon: "🗺️" },
    { label: "Stops Completed", value: weekStats.stops_completed.toString(), icon: "✅" },
    { label: "Rating", value: `${runner.rating || "5.0"}`, icon: "⭐" },
    { label: "Earnings", value: formatCents(weekStats.earnings_this_week), icon: "💰" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Today */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 p-6 text-white shadow-lg">
        <p className="text-emerald-100 text-sm">Good {getGreeting()},</p>
        <h2 className="text-2xl font-bold mt-1">Ready for today's route?</h2>
        {todayRoute ? (
          <>
            <p className="mt-2 text-emerald-200 text-sm">
              You have <span className="font-bold text-white">{todayRoute.stops_count - todayRoute.completed} stops</span> remaining in {todayRoute.town}
            </p>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex-1 h-2 rounded-full bg-emerald-700/50">
                <div className="h-2 rounded-full bg-white" style={{ width: `${todayRoute.stops_count > 0 ? (todayRoute.completed / todayRoute.stops_count) * 100 : 0}%` }} />
              </div>
              <span className="text-sm font-semibold">{todayRoute.completed}/{todayRoute.stops_count}</span>
            </div>
            <div className="mt-4 flex gap-3">
              <Link to="/runner/routes" className="flex-1 rounded-xl bg-white px-4 py-2.5 text-center text-sm font-semibold text-emerald-700 hover:bg-emerald-50 transition-all">
                Continue Route
              </Link>
              <Link to="/runner/my-routes" className="rounded-xl bg-emerald-700/50 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-all">
                View Details
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-emerald-200 text-sm">No active route today. Check available routes below.</p>
            <div className="mt-4">
              <Link to="/runner/routes" className="inline-block rounded-xl bg-white px-6 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 transition-all">
                Find Routes
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <span className="text-xl">{s.icon}</span>
            <p className="mt-2 text-xl font-bold text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-900">Recent Activity</h3>
          {todayRoute && <span className="badge-amber">In Progress</span>}
        </div>
        <div className="space-y-3">
          {recentStops.length > 0 ? recentStops.map((s: any) => (
            <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-base">✅</div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{s.address}</p>
                  <p className="text-xs text-slate-500">
                    {s.completed_at ? new Date(s.completed_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                    {s.after_photo_url && " • 📸 Photo verified"}
                  </p>
                </div>
              </div>
            </div>
          )) : (
            <p className="text-sm text-slate-400 text-center py-4">No completed stops yet today</p>
          )}
        </div>
      </div>

      {/* Quick Links */}
      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-4">Quick Links</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Available Routes", icon: "🗺️", to: "/runner/routes" },
            { label: "My Earnings", icon: "💰", to: "/runner/earnings" },
            { label: "Edit Profile", icon: "👤", to: "/runner/profile" },
            { label: "Help & Support", icon: "💬", to: "/runner/support" },
          ].map((l) => (
            <Link key={l.label} to={l.to as any} className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-3 text-center transition-all hover:border-emerald-300 hover:bg-emerald-50/50">
              <span className="text-xl">{l.icon}</span>
              <span className="text-xs font-medium text-slate-700">{l.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
