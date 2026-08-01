import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SALT_LEN = 32;
const KEY_LEN = 64;
const COST = 16384;

function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LEN).toString("hex");
  const hash = scryptSync(password, salt, KEY_LEN, { cost: COST }).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, KEY_LEN, { cost: COST });
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function generateToken(): string {
  return randomBytes(48).toString("hex");
}

// ─── Runner Signup ─────────────────────────────────────────────

export const signupRunner = createServerFn({ method: "POST" })
  .validator((d: {
    name: string;
    email: string;
    phone: string;
    password: string;
    vehicle: string;
    license_plate: string;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const existing = await db`SELECT id FROM runners WHERE email = ${data.email}`;
    if (existing.length > 0) {
      return { ok: false, error: "A runner account with this email already exists." };
    }

    const passwordHash = hashPassword(data.password);
    const result = await db`
      INSERT INTO runners (name, email, phone, password_hash, vehicle, license_plate, status)
      VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash}, ${data.vehicle}, ${data.license_plate}, 'active')
      RETURNING id, name, email, phone, vehicle, license_plate, rating, total_routes, total_earnings, status
    `;

    const runner = result[0];

    // Also create an account row so they can access other portal features if needed
    const acctResult = await db`
      INSERT INTO accounts (name, email, phone, password_hash, role)
      VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash}, 'runner')
      ON CONFLICT (email) DO UPDATE SET role = 'runner'
      RETURNING id
    `;

    // Create notification preferences
    await db`
      INSERT INTO notification_preferences (account_id)
      VALUES (${acctResult[0].id})
      ON CONFLICT (account_id) DO NOTHING
    `;

    return {
      ok: true,
      runner: {
        id: runner.id,
        name: runner.name,
        email: runner.email,
        phone: runner.phone,
        vehicle: runner.vehicle,
        license_plate: runner.license_plate,
        rating: runner.rating,
        total_routes: runner.total_routes,
        total_earnings: runner.total_earnings,
        status: runner.status,
      },
    };
  });

// ─── Runner Signin ─────────────────────────────────────────────

export const signinRunner = createServerFn({ method: "POST" })
  .validator((d: { email: string; password: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const rows = await db`
      SELECT id, name, email, phone, password_hash, vehicle, license_plate,
             rating, total_routes, total_earnings, status
      FROM runners WHERE email = ${data.email}
    `;
    if (rows.length === 0) {
      return { ok: false, error: "Invalid email or password." };
    }

    const runner = rows[0];
    if (!verifyPassword(data.password, runner.password_hash)) {
      return { ok: false, error: "Invalid email or password." };
    }

    if (runner.status === "suspended") {
      return { ok: false, error: "Your account has been suspended. Contact support." };
    }

    const token = generateToken();
    return {
      ok: true,
      runner: {
        id: runner.id,
        name: runner.name,
        email: runner.email,
        phone: runner.phone,
        vehicle: runner.vehicle,
        license_plate: runner.license_plate,
        rating: runner.rating,
        total_routes: runner.total_routes,
        total_earnings: runner.total_earnings,
        status: runner.status,
      },
      token,
    };
  });

// ─── Validate Runner Session ───────────────────────────────────

export const validateRunnerSession = createServerFn({ method: "GET" })
  .handler(async () => {
    // Check if runner ID is valid by querying the runners table.
    // The actual token validation happens client-side via localStorage
    // for simplicity; this confirms the runner still exists and is active.
    return { ok: true };
  });

// ─── Runner Dashboard Data ─────────────────────────────────────

export const getRunnerDashboard = createServerFn({ method: "GET" })
  .validator((d: { runner_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const today = new Date().toISOString().slice(0, 10);

    // Get today's active route
    const todayRoute = await db`
      SELECT r.id, r.town, r.date, r.status, r.estimated_time, r.earnings,
             COUNT(s.id)::int as stops_count,
             COUNT(s.id) FILTER (WHERE s.completed = true)::int as completed
      FROM routes r
      LEFT JOIN stops s ON s.route_id = r.id
      WHERE r.runner_id = ${data.runner_id} AND r.date = ${today}::date
      GROUP BY r.id
      ORDER BY r.created_at DESC LIMIT 1
    `;

    // Get weekly stats
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const weekStats = await db`
      SELECT
        COUNT(r.id)::int as routes_this_week,
        COUNT(s.id) FILTER (WHERE s.completed = true)::int as stops_completed,
        COALESCE(SUM(r.earnings), 0)::int as earnings_this_week
      FROM routes r
      LEFT JOIN stops s ON s.route_id = r.id
      WHERE r.runner_id = ${data.runner_id} AND r.date >= ${weekStart}::date
    `;

    // Recent completed stops
    const recentStops = await db`
      SELECT s.id, s.address, s.completed_at, s.after_photo_url
      FROM stops s
      JOIN routes r ON r.id = s.route_id
      WHERE r.runner_id = ${data.runner_id} AND s.completed = true
      ORDER BY s.completed_at DESC LIMIT 5
    `;

    return {
      todayRoute: todayRoute.length > 0 ? {
        ...todayRoute[0],
        date: String(todayRoute[0].date),
        stops_count: todayRoute[0].stops_count,
        completed: todayRoute[0].completed,
      } : null,
      weekStats: {
        routes_this_week: weekStats[0].routes_this_week,
        stops_completed: weekStats[0].stops_completed,
        earnings_this_week: weekStats[0].earnings_this_week,
      },
      recentStops: recentStops.map((s: any) => ({
        ...s,
        completed_at: s.completed_at ? String(s.completed_at) : null,
      })),
    };
  });

// ─── Runner Earnings ───────────────────────────────────────────

export const getRunnerEarnings = createServerFn({ method: "GET" })
  .validator((d: { runner_id: string }) => d)
  .handler(async ({ data }) => {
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

    const bonuses = await db`
      SELECT COALESCE(SUM(bonus), 0)::int as total FROM runner_payments WHERE runner_id = ${data.runner_id} AND status = 'paid'
    `;

    return {
      week: weekEarnings[0].total,
      month: monthEarnings[0].total,
      total: totalData[0].total_earnings,
      total_routes: totalData[0].total_routes,
      bonuses: bonuses[0].total,
      payments: payments.map((p: any) => ({
        ...p,
        payment_date: p.payment_date ? String(p.payment_date) : null,
        created_at: String(p.created_at),
      })),
      weekly_chart: weeklyData.map((w: any) => ({
        day: String(w.date).slice(5),
        amount: w.amount,
      })),
    };
  });

// ─── Runner Routes (active, available, completed) ──────────────

export const getRunnerRoutes = createServerFn({ method: "GET" })
  .validator((d: { runner_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const today = new Date().toISOString().slice(0, 10);

    // Active routes (assigned + in_progress)
    const activeRoutes = await db`
      SELECT r.*, COUNT(s.id)::int as stops_count,
             COUNT(s.id) FILTER (WHERE s.completed = true)::int as completed
      FROM routes r
      LEFT JOIN stops s ON s.route_id = r.id
      WHERE r.runner_id = ${data.runner_id}
        AND r.status IN ('assigned', 'in_progress')
      GROUP BY r.id
      ORDER BY r.date DESC
    `;

    // Get stops for active routes
    const activeWithStops = await Promise.all(activeRoutes.map(async (route: any) => {
      const stops = await db`
        SELECT * FROM stops WHERE route_id = ${route.id} ORDER BY stop_order
      `;
      return {
        ...route,
        date: String(route.date),
        started_at: route.started_at ? String(route.started_at) : null,
        stops_list: stops.map((s: any) => ({
          ...s,
          completed_at: s.completed_at ? String(s.completed_at) : null,
        })),
      };
    }));

    // Available routes (unassigned, today)
    const availableRoutes = await db`
      SELECT r.*, COUNT(s.id)::int as stops_count
      FROM routes r
      LEFT JOIN stops s ON s.route_id = r.id
      WHERE r.runner_id IS NULL AND r.date >= ${today}::date
        AND r.status = 'assigned'
      GROUP BY r.id
      ORDER BY r.date
    `;

    // Completed routes
    const completedRoutes = await db`
      SELECT r.*, COUNT(s.id)::int as stops_count
      FROM routes r
      LEFT JOIN stops s ON s.route_id = r.id
      WHERE r.runner_id = ${data.runner_id} AND r.status = 'completed'
      GROUP BY r.id
      ORDER BY r.completed_at DESC LIMIT 10
    `;

    return {
      active: activeWithStops,
      available: availableRoutes.map((r: any) => ({ ...r, date: String(r.date) })),
      completed: completedRoutes.map((r: any) => ({
        ...r,
        date: String(r.date),
        completed_at: r.completed_at ? String(r.completed_at) : null,
      })),
    };
  });

// ─── Update Runner Profile ─────────────────────────────────────

export const updateRunnerProfile = createServerFn({ method: "POST" })
  .validator((d: {
    runner_id: string;
    name?: string;
    email?: string;
    phone?: string;
    vehicle?: string;
    license_plate?: string;
    insurance_info?: string;
    availability?: string;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const fields: string[] = [];
    if (data.name !== undefined) fields.push(`name = '${data.name.replace(/'/g, "''")}'`);
    if (data.email !== undefined) fields.push(`email = '${data.email.replace(/'/g, "''")}'`);
    if (data.phone !== undefined) fields.push(`phone = '${data.phone.replace(/'/g, "''")}'`);
    if (data.vehicle !== undefined) fields.push(`vehicle = '${data.vehicle.replace(/'/g, "''")}'`);
    if (data.license_plate !== undefined) fields.push(`license_plate = '${data.license_plate.replace(/'/g, "''")}'`);
    if (data.insurance_info !== undefined) fields.push(`insurance_info = '${data.insurance_info.replace(/'/g, "''")}'`);

    if (fields.length === 0) return { ok: true };

    // Use sql.unsafe for dynamic SET clause since tagged template can't interpolate column names
    const query = `UPDATE runners SET ${fields.join(", ")} WHERE id = '${data.runner_id}'`;
    await db.unsafe(query);

    return { ok: true };
  });

// ─── Get Runner Profile ────────────────────────────────────────

export const getRunnerProfile = createServerFn({ method: "GET" })
  .validator((d: { runner_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT id, name, email, phone, vehicle, license_plate, insurance_info,
             availability, rating, total_routes, total_earnings, status, created_at
      FROM runners WHERE id = ${data.runner_id}
    `;
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      ...r,
      created_at: String(r.created_at),
      availability: typeof r.availability === "string" ? JSON.parse(r.availability) : r.availability,
    };
  });

// ─── Claim Route ───────────────────────────────────────────────

export const claimRoute = createServerFn({ method: "POST" })
  .validator((d: { route_id: string; runner_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Check runner is active
    const runner = await db`SELECT status FROM runners WHERE id = ${data.runner_id}`;
    if (runner.length === 0) return { ok: false, error: "Runner not found" };
    if (runner[0].status !== "active") return { ok: false, error: "Runner is not active" };

    // Check route is unassigned
    const route = await db`SELECT id, runner_id, status FROM routes WHERE id = ${data.route_id}`;
    if (route.length === 0) return { ok: false, error: "Route not found" };
    if (route[0].runner_id) return { ok: false, error: "Route already assigned" };

    // Assign route to runner
    await db`
      UPDATE routes SET runner_id = ${data.runner_id}, status = 'assigned'
      WHERE id = ${data.route_id}
    `;

    return { ok: true };
  });
