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
    return { active: activeWithStops, available: [], completed: [] };
  });

export const Route = createFileRoute("/runner/my-routes")({
  component: MyRoutes,
});

function formatCents(c: number) { return `$${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }

function MyRoutes() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
    if (runner.id) {
      getRunnerRoutes({ data: { runner_id: runner.id } })
        .then(setData)
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) return <div className="py-12 text-center text-slate-400">Loading routes...</div>;

  const activeRoutes = data?.active || [];
  const mapsUrl = (lat: number, lng: number) =>
    `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

  if (activeRoutes.length === 0) {
    return (
      <div className="card text-center py-12">
        <span className="text-5xl">🗺️</span>
        <h3 className="mt-3 font-semibold text-slate-900">No Active Route</h3>
        <p className="mt-1 text-sm text-slate-500">You don't have any active routes assigned. Check available routes.</p>
        <Link to="/runner/routes" className="btn-primary mt-4 inline-block text-sm">Find Routes</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {activeRoutes.map((route: any) => (
        <div key={route.id}>
          {/* Route Header */}
          <div className="card mb-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">{route.town}</h2>
                <p className="text-xs text-slate-500">{route.date}</p>
              </div>
              <span className={route.status === "in_progress" ? "badge-amber" : "badge-green"}>
                {route.status === "in_progress" ? "In Progress" : "Assigned"}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-lg font-bold text-slate-900">{route.stops_count}</p>
                <p className="text-[10px] text-slate-500">Stops</p>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2">
                <p className="text-lg font-bold text-emerald-700">{route.completed}</p>
                <p className="text-[10px] text-slate-500">Done</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-lg font-bold text-slate-900">{formatCents(route.earnings || 0)}</p>
                <p className="text-[10px] text-slate-500">Earnings</p>
              </div>
            </div>
            <div className="mt-3 h-2 rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-emerald-600" style={{ width: `${route.stops_count > 0 ? (route.completed / route.stops_count) * 100 : 0}%` }} />
            </div>
          </div>

          {/* Stop List */}
          {route.stops_list?.length > 0 ? route.stops_list.map((stop: any) => (
            <div
              key={stop.id}
              className={`card border-2 mb-3 ${stop.completed ? "border-emerald-100 bg-emerald-50/30" : "border-slate-200"}`}
            >
              <div className="flex items-start gap-3">
                <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  stop.completed ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                }`}>
                  {stop.completed ? "✓" : stop.stop_order}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900">{stop.address}</p>
                  {stop.unit && <p className="text-xs text-slate-500">{stop.unit}</p>}
                  <p className="text-xs text-slate-500">{stop.city}, {stop.state} {stop.zip_code}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span className="badge-slate text-[10px] capitalize">{stop.service_type}</span>
                    {stop.can_location && <span className="badge-slate text-[10px]">{stop.can_location}</span>}
                  </div>
                  {stop.instructions && (
                    <p className="mt-1 text-xs text-amber-700">📝 {stop.instructions}</p>
                  )}
                  {stop.gate_code && (
                    <p className="text-xs text-emerald-700">🔑 Gate: {stop.gate_code}</p>
                  )}
                </div>
              </div>

              {!stop.completed && (
                <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                  {stop.gps_lat && stop.gps_lng && (
                    <a
                      href={mapsUrl(Number(stop.gps_lat), Number(stop.gps_lng))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-all"
                    >
                      🧭 Navigate
                    </a>
                  )}
                  <a
                    href="tel:+12014860347"
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-all"
                  >
                    📞 Call
                  </a>
                  <Link
                    to="/runner/stop/$stopId"
                    params={{ stopId: stop.id }}
                    className="btn-primary flex-1 text-center text-xs px-3 py-1.5"
                  >
                    Complete Stop
                  </Link>
                </div>
              )}
            </div>
          )) : (
            <p className="text-sm text-slate-400 text-center py-4">No stops assigned to this route</p>
          )}

          {/* All Done */}
          {route.stops_list?.length > 0 && route.stops_list.every((s: any) => s.completed) && (
            <div className="card text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
                <svg className="h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
              </div>
              <h3 className="mt-3 text-lg font-bold text-slate-900">Route Complete!</h3>
              <p className="text-sm text-slate-500">All {route.stops_count} stops finished. Great work!</p>
              <Link to="/runner/routes" className="btn-primary mt-4 inline-block">View Available Routes</Link>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
