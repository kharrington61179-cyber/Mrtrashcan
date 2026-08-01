import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

// ─── Route Optimization (nearest-neighbor heuristic) ────────────

export const optimizeRoute = createServerFn({ method: "POST" })
  .validator((d: { route_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Fetch all stops for this route with GPS coordinates
    const stops = await db`
      SELECT id, address, gps_lat, gps_lng, stop_order
      FROM stops
      WHERE route_id = ${data.route_id}
      ORDER BY stop_order
    `;

    if (stops.length <= 1) return { ok: true, stops: stops.map((s: any) => s.id), distance_saved: 0 };

    // Nearest-neighbor heuristic: start from first stop (depot), repeatedly pick nearest unvisited
    const unvisited = stops.map((s: any, i: number) => ({
      id: s.id,
      lat: s.gps_lat || 0,
      lng: s.gps_lng || 0,
      idx: i,
    }));

    const optimized: typeof unvisited = [];
    const start = unvisited.shift()!; // keep first stop as start
    optimized.push(start);

    while (unvisited.length > 0) {
      const last = optimized[optimized.length - 1];
      let nearestIdx = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < unvisited.length; i++) {
        const dist = haversine(last.lat, last.lng, unvisited[i].lat, unvisited[i].lng);
        if (dist < nearestDist) { nearestDist = dist; nearestIdx = i; }
      }
      optimized.push(unvisited.splice(nearestIdx, 1)[0]);
    }

    // Update stop_order in DB
    for (let i = 0; i < optimized.length; i++) {
      await db`UPDATE stops SET stop_order = ${i + 1} WHERE id = ${optimized[i].id}`;
    }

    // Calculate original vs optimized distance
    const originalDist = pathDistance(stops.map((s: any) => ({ lat: s.gps_lat || 0, lng: s.gps_lng || 0 })));
    const optimizedDist = pathDistance(optimized.map(s => ({ lat: s.lat, lng: s.lng })));
    const saved = Math.max(0, Math.round((originalDist - optimizedDist) * 100) / 100);

    return {
      ok: true,
      stop_order: optimized.map(s => s.id),
      original_distance_km: Math.round(originalDist * 100) / 100,
      optimized_distance_km: Math.round(optimizedDist * 100) / 100,
      distance_saved_km: saved,
    };
  });

// ─── Auto-Assign Runner (nearest available) ─────────────────────

export const autoAssignRunner = createServerFn({ method: "POST" })
  .validator((d: { route_id: string; lat: number; lng: number }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Find all active, available runners
    const runners = await db`
      SELECT id, name, rating, total_routes, availability
      FROM runners
      WHERE status = 'active'
      ORDER BY rating DESC
    `;

    if (runners.length === 0) return { ok: false, error: "No active runners available" };

    // Pick the first available runner (in a real system, we'd use GPS proximity and workload)
    const bestRunner = runners[0] as any;

    // Assign the route
    await db`
      UPDATE routes
      SET runner_id = ${bestRunner.id}, status = 'assigned'
      WHERE id = ${data.route_id}
    `;

    return {
      ok: true,
      runner: { id: bestRunner.id, name: bestRunner.name, rating: bestRunner.rating },
      reason: "Highest rated available runner assigned",
    };
  });

// ─── Workload Balancing ─────────────────────────────────────────

export const balanceWorkloads = createServerFn({ method: "POST" })
  .validator((d: { date: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Get all routes for the given date that are still 'assigned' (not started)
    const routes = await db`
      SELECT id, runner_id, estimated_time, town
      FROM routes
      WHERE date = ${data.date}::date AND status = 'assigned'
      ORDER BY estimated_time DESC
    `;

    // Get all active runners with their current workload for the date
    const runners = await db`
      SELECT r.id, r.name, r.status,
        COALESCE(SUM(rt.estimated_time), 0)::int as total_minutes,
        COUNT(rt.id)::int as route_count
      FROM runners r
      LEFT JOIN routes rt ON rt.runner_id = r.id AND rt.date = ${data.date}::date
      WHERE r.status = 'active'
      GROUP BY r.id, r.name, r.status
      ORDER BY total_minutes ASC
    `;

    if (runners.length === 0) return { ok: false, error: "No active runners" };

    // Greedy: assign heaviest routes to lightest runners
    const assignments: { route_id: string; runner_id: string; runner_name: string }[] = [];
    const runnerLoads = new Map(runners.map((r: any) => [r.id, r.total_minutes]));

    for (const route of routes) {
      // Find least loaded runner
      let minLoad = Infinity;
      let bestRunnerId = "";
      let bestRunnerName = "";
      for (const [rid, load] of runnerLoads) {
        if (load < minLoad) { minLoad = load; bestRunnerId = rid; bestRunnerName = runners.find((r: any) => r.id === rid)?.name || ""; }
      }
      // Assign
      await db`UPDATE routes SET runner_id = ${bestRunnerId} WHERE id = ${route.id}`;
      runnerLoads.set(bestRunnerId, minLoad + (route.estimated_time || 90));
      assignments.push({ route_id: route.id, runner_id: bestRunnerId, runner_name: bestRunnerName });
    }

    return {
      ok: true,
      assignments,
      summary: `${assignments.length} routes balanced across ${runners.length} runners`,
    };
  });

// ─── Daily Report Generation ────────────────────────────────────

export const generateDailyReport = createServerFn({ method: "GET" })
  .validator((d: { date?: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const date = data.date || new Date().toISOString().slice(0, 10);

    const [
      routes,
      stops,
      revenue,
      runners,
    ] = await Promise.all([
      db`SELECT COUNT(*)::int as total, COUNT(*) FILTER (WHERE status = 'completed')::int as completed FROM routes WHERE date = ${date}::date`,
      db`SELECT COUNT(*)::int as total, COUNT(*) FILTER (WHERE completed = true)::int as completed, COUNT(*) FILTER (WHERE completed = false)::int as missed FROM stops WHERE route_id IN (SELECT id FROM routes WHERE date = ${date}::date)`,
      db`SELECT COALESCE(SUM(amount_cents), 0)::int as total FROM invoices WHERE status = 'paid' AND paid_at::date = ${date}::date`,
      db`SELECT r.id, r.name, rt.id as route_id, rt.status as route_status FROM runners r LEFT JOIN routes rt ON rt.runner_id = r.id AND rt.date = ${date}::date WHERE r.status = 'active'`,
    ]);

    // Build runner summaries
    const runnerMap = new Map<string, { name: string; routes: number; completed: number }>();
    for (const row of runners) {
      if (!runnerMap.has(row.id)) runnerMap.set(row.id, { name: row.name, routes: 0, completed: 0 });
      if (row.route_id) {
        const r = runnerMap.get(row.id)!;
        r.routes++;
        if (row.route_status === "completed") r.completed++;
      }
    }

    const report = {
      date,
      generated_at: new Date().toISOString(),
      routes: { total: routes[0].total, completed: routes[0].completed, completion_rate: routes[0].total > 0 ? Math.round((routes[0].completed / routes[0].total) * 100) : 0 },
      stops: { total: stops[0].total, completed: stops[0].completed, missed: stops[0].missed, completion_rate: stops[0].total > 0 ? Math.round((stops[0].completed / stops[0].total) * 100) : 0 },
      revenue_cents: revenue[0].total,
      runners: Array.from(runnerMap.values()),
      active_runners_count: runnerMap.size,
    };

    return report;
  });

// ─── Haversine distance helper ──────────────────────────────────

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number { return deg * (Math.PI / 180); }

function pathDistance(points: { lat: number; lng: number }[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversine(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}
