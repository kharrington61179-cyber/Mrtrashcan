import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getRunnerRoutes = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const today = new Date().toISOString().slice(0, 10);
    const activeRoutes = await db`SELECT r.*, COUNT(s.id)::int as stops_count, COUNT(s.id) FILTER (WHERE s.completed = true)::int as completed FROM routes r LEFT JOIN stops s ON s.route_id = r.id WHERE r.runner_id = ${data.runner_id} AND r.status IN ('assigned', 'in_progress') GROUP BY r.id ORDER BY r.date DESC`;
    const activeWithStops = await Promise.all(activeRoutes.map(async (route: any) => {
      const stops = await db`SELECT * FROM stops WHERE route_id = ${route.id} ORDER BY stop_order`;
      return { ...route, date: String(route.date), started_at: route.started_at ? String(route.started_at) : null, stops_list: stops.map((s: any) => ({ ...s, completed_at: s.completed_at ? String(s.completed_at) : null })) };
    }));
    const availableRoutes = await db`SELECT r.*, COUNT(s.id)::int as stops_count FROM routes r LEFT JOIN stops s ON s.route_id = r.id WHERE r.runner_id IS NULL AND r.date >= ${today}::date AND r.status = 'assigned' GROUP BY r.id ORDER BY r.date`;
    const completedRoutes = await db`SELECT r.*, COUNT(s.id)::int as stops_count FROM routes r LEFT JOIN stops s ON s.route_id = r.id WHERE r.runner_id = ${data.runner_id} AND r.status = 'completed' GROUP BY r.id ORDER BY r.completed_at DESC LIMIT 10`;
    return {
      active: activeWithStops,
      available: availableRoutes.map((r: any) => ({ ...r, date: String(r.date) })),
      completed: completedRoutes.map((r: any) => ({ ...r, date: String(r.date), completed_at: r.completed_at ? String(r.completed_at) : null })),
    };
  });

const claimRouteFn = createServerFn({ method: "POST" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const runner = await db`SELECT status FROM runners WHERE id = ${data.runner_id}`;
    if (runner.length === 0) return { ok: false, error: "Runner not found" };
    if (runner[0].status !== "active") return { ok: false, error: "Runner is not active" };
    const route = await db`SELECT id, runner_id, status FROM routes WHERE id = ${data.route_id}`;
    if (route.length === 0) return { ok: false, error: "Route not found" };
    if (route[0].runner_id) return { ok: false, error: "Route already assigned" };
    await db`UPDATE routes SET runner_id = ${data.runner_id}, status = 'assigned' WHERE id = ${data.route_id}`;
    return { ok: true };
  });

export const Route = createFileRoute("/runner/routes")({
  component: RunnerRoutes,
});

function formatCents(c: number) { return `$${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }

function RunnerRoutes() {
  const [tab, setTab] = useState<"active" | "available" | "completed">("active");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
    if (runner.id) {
      getRunnerRoutes({ data: { runner_id: runner.id } })
        .then(setData)
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  if (loading) return <div className="py-12 text-center text-slate-400">Loading routes...</div>;

  const activeRoutes = data?.active || [];
  const availableRoutes = data?.available || [];
  const completedRoutes = data?.completed || [];

  return (
    <div>
      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
        {(["active", "available", "completed"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-all ${
              tab === t ? "bg-emerald-600 text-white" : "text-slate-500 hover:bg-slate-50"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Active Routes */}
      {tab === "active" && activeRoutes.length > 0 && activeRoutes.map((route: any) => (
        <div key={route.id} className="space-y-4">
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-semibold text-slate-900">{route.town}</h3>
                <p className="text-xs text-slate-500">{route.stops_count} stops • {route.estimated_time || "N/A"} min • {formatCents(route.earnings || 0)}</p>
              </div>
              <span className={route.status === "in_progress" ? "badge-amber" : "badge-green"}>{route.status === "in_progress" ? "In Progress" : "Assigned"}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 mb-4">
              <div className="h-2 rounded-full bg-emerald-600" style={{ width: `${route.stops_count > 0 ? (route.completed / route.stops_count) * 100 : 0}%` }} />
            </div>

            {/* Stop List */}
            <div className="space-y-2">
              {route.stops_list?.map((stop: any) => (
                <div
                  key={stop.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    stop.completed ? "border-emerald-100 bg-emerald-50/50" : "border-slate-200"
                  }`}
                >
                  <div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                    stop.completed ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}>
                    {stop.completed ? "✓" : stop.stop_order}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{stop.address}</p>
                    {stop.instructions && <p className="text-xs text-slate-400 truncate">📝 {stop.instructions}</p>}
                  </div>
                  {!stop.completed ? (
                    <Link to="/runner/stop/$stopId" params={{ stopId: stop.id }} className="btn-primary text-xs px-3 py-1.5">
                      Start
                    </Link>
                  ) : (
                    <span className="badge-green text-xs">Done</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {route.stops_list?.filter((s: any) => !s.completed).length > 0 && (
            <Link
              to={`/runner/stop/$stopId`}
              params={{ stopId: route.stops_list.find((s: any) => !s.completed)?.id || "s1" }}
              className="btn-primary w-full"
            >
              Start Next Stop →
            </Link>
          )}
        </div>
      ))}
      {tab === "active" && activeRoutes.length === 0 && (
        <div className="card text-center py-8">
          <p className="text-slate-500">No active routes. Check available routes!</p>
          <button onClick={() => setTab("available")} className="btn-primary mt-4 text-sm">View Available</button>
        </div>
      )}

      {/* Available Routes */}
      {tab === "available" && (
        <div className="space-y-3">
          {availableRoutes.length > 0 ? availableRoutes.map((r: any) => (
            <div key={r.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{r.town}</h3>
                <p className="text-sm text-slate-500">{r.date} • {r.stops_count} stops • {r.estimated_time || "N/A"} min</p>
                <p className="text-lg font-bold text-emerald-700 mt-1">{formatCents(r.earnings || 0)}</p>
              </div>
              <button className="btn-primary text-sm px-5 py-2 self-start" onClick={async () => {
                const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
                if (runner.id) {
                  await claimRouteFn({ data: { route_id: r.id, runner_id: runner.id } }).catch(() => {});
                  loadData();
                }
              }}>
                Claim Route
              </button>
            </div>
          )) : (
            <div className="card text-center py-8">
              <p className="text-slate-500">No available routes right now. Check back later!</p>
            </div>
          )}
        </div>
      )}

      {/* Completed Routes */}
      {tab === "completed" && (
        <div className="space-y-3">
          {completedRoutes.length > 0 ? completedRoutes.map((r: any) => (
            <div key={r.id} className="card flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{r.town}</h3>
                <p className="text-sm text-slate-500">{r.date} • {r.stops_count} stops</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-slate-900">{formatCents(r.earnings || 0)}</p>
              </div>
            </div>
          )) : (
            <div className="card text-center py-8">
              <p className="text-slate-500">No completed routes yet. Get out there!</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
