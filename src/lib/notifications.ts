import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

type NotifType = "service_reminder" | "crew_en_route" | "service_completed" | "payment_reminder" | "payment_receipt" | "welcome";
type NotifChannel = "email" | "sms" | "push";

// ─── Send a notification ───────────────────────────────────────

export const sendNotification = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;
    type: NotifType;
    title: string;
    body: string;
    channel?: NotifChannel;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Check notification preferences — skip if disabled
    const prefs = await db`
      SELECT ${sql(data.type)} as enabled, email_enabled, sms_enabled
      FROM notification_preferences WHERE account_id = ${data.account_id}
    `;

    if (prefs.length > 0) {
      const p = prefs[0] as any;
      const channel = data.channel || "email";
      if (channel === "email" && !p.email_enabled) return { ok: true, skipped: "email disabled" };
      if (channel === "sms" && !p.sms_enabled) return { ok: true, skipped: "sms disabled" };
      if (!p.enabled) return { ok: true, skipped: "type disabled" };
    }

    // Insert notification
    const result = await db`
      INSERT INTO notifications (account_id, type, title, body, channel)
      VALUES (${data.account_id}, ${data.type}, ${data.title}, ${data.body}, ${data.channel || "email"})
      RETURNING id
    `;

    // In production, this would trigger an actual email/SMS/push.
    // For now we just log to the database — the notification is "sent".

    return { ok: true, notification_id: result[0].id };
  });

// ─── Send service-completed notification (after stop completion) ─

export const notifyServiceCompleted = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;    // customer's account ID
    runner_name: string;
    after_photo_url?: string;
    address: string;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    const now = new Date().toLocaleString("en-US", {
      hour: "numeric", minute: "2-digit", hour12: true,
    });

    const title = "Service Completed 🎉";
    const body = `${data.runner_name} completed service at ${data.address} at ${now}.${data.after_photo_url ? ` After photo available.` : ""}`;

    await db`
      INSERT INTO notifications (account_id, type, title, body, channel)
      VALUES (${data.account_id}, 'service_completed', ${title}, ${body}, 'push')
    `;

    // Also send email notification if enabled
    const prefs = await db`
      SELECT email_enabled FROM notification_preferences WHERE account_id = ${data.account_id}
    `;
    if (prefs.length > 0 && (prefs[0] as any).email_enabled) {
      await db`
        INSERT INTO notifications (account_id, type, title, body, channel)
        VALUES (${data.account_id}, 'service_completed', ${title}, ${body}, 'email')
      `;
    }

    return { ok: true };
  });

// ─── Get notifications for a customer ──────────────────────────

export const getNotifications = createServerFn({ method: "GET" })
  .validator((d: { account_id: string; limit?: number }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT * FROM notifications
      WHERE account_id = ${data.account_id}
      ORDER BY sent_at DESC
      LIMIT ${data.limit || 20}
    `;
    return rows.map((r: any) => ({ ...r, sent_at: String(r.sent_at) }));
  });

// ─── Get unread notification count ─────────────────────────────

export const getUnreadCount = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const result = await db`
      SELECT COUNT(*)::int as cnt FROM notifications
      WHERE account_id = ${data.account_id} AND read = false
    `;
    return { count: result[0].cnt };
  });

// ─── Mark notification as read ─────────────────────────────────

export const markRead = createServerFn({ method: "POST" })
  .validator((d: { notification_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    await db`UPDATE notifications SET read = true WHERE id = ${data.notification_id}`;
    return { ok: true };
  });

// ─── Mark all notifications as read ────────────────────────────

export const markAllRead = createServerFn({ method: "POST" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    await db`UPDATE notifications SET read = true WHERE account_id = ${data.account_id} AND read = false`;
    return { ok: true };
  });

// ─── Get notification preferences ──────────────────────────────

export const getNotificationPrefs = createServerFn({ method: "GET" })
  .validator((d: { account_id: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT * FROM notification_preferences WHERE account_id = ${data.account_id}
    `;
    if (rows.length === 0) return { service_reminder: true, crew_en_route: true, service_completed: true, payment_reminder: true, email_enabled: true, sms_enabled: false };
    const r = rows[0] as any;
    return { ...r, created_at: String(r.created_at), updated_at: String(r.updated_at) };
  });

// ─── Update notification preferences ───────────────────────────

export const updateNotificationPrefs = createServerFn({ method: "POST" })
  .validator((d: {
    account_id: string;
    service_reminder?: boolean;
    crew_en_route?: boolean;
    service_completed?: boolean;
    payment_reminder?: boolean;
    email_enabled?: boolean;
    sms_enabled?: boolean;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Build SET clause dynamically
    const updates: string[] = [];
    const vals: any[] = [data.account_id];
    let idx = 2;

    for (const [key, value] of Object.entries(data)) {
      if (key === "account_id") continue;
      updates.push(`${key} = $${idx}`);
      vals.push(value);
      idx++;
    }

    if (updates.length === 0) return { ok: true };

    // Use raw sql since we're building dynamic columns
    await db`
      UPDATE notification_preferences
      SET ${sql(updates.join(", "))}
      WHERE account_id = ${data.account_id}
    `;

    // Simplified: use individual updates
    const prefs: any = {};
    if (data.service_reminder !== undefined) prefs.service_reminder = data.service_reminder;
    if (data.crew_en_route !== undefined) prefs.crew_en_route = data.crew_en_route;
    if (data.service_completed !== undefined) prefs.service_completed = data.service_completed;
    if (data.payment_reminder !== undefined) prefs.payment_reminder = data.payment_reminder;
    if (data.email_enabled !== undefined) prefs.email_enabled = data.email_enabled;
    if (data.sms_enabled !== undefined) prefs.sms_enabled = data.sms_enabled;

    if (Object.keys(prefs).length > 0) {
      await db`UPDATE notification_preferences SET ${db(prefs)} WHERE account_id = ${data.account_id}`;
    }

    return { ok: true };
  });

// ─── Send bulk notifications (for crew en-route to all customers on a route) ─

export const notifyCrewEnRoute = createServerFn({ method: "POST" })
  .validator((d: {
    route_id: string;
    runner_name: string;
    eta_minutes: number;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // Find all stops (customers) on this route
    const stops = await db`
      SELECT s.customer_id, s.address
      FROM stops s
      WHERE s.route_id = ${data.route_id} AND s.customer_id IS NOT NULL
    `;

    const title = "Crew En Route! 🚛";
    for (const stop of stops) {
      const body = `${data.runner_name} is on the way to ${stop.address}. ETA: ~${data.eta_minutes} minutes.`;
      await db`
        INSERT INTO notifications (account_id, type, title, body, channel)
        VALUES (${stop.customer_id}, 'crew_en_route', ${title}, ${body}, 'push')
      `;
    }

    return { ok: true, notified: stops.length };
  });
