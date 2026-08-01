import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getNotificationPrefs = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const rows = await db`SELECT * FROM notification_preferences WHERE account_id = ${data.account_id}`;
    if (rows.length === 0) return { service_reminder: true, crew_en_route: true, service_completed: true, payment_reminder: true, email_enabled: true, sms_enabled: false };
    const r = rows[0] as any;
    return { ...r, created_at: String(r.created_at), updated_at: String(r.updated_at) };
  });

const updateNotificationPrefs = createServerFn({ method: "POST" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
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

export const Route = createFileRoute("/dashboard/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const [profile, setProfile] = useState({
    name: "Jane Doe",
    email: "jane@example.com",
    phone: "(503) 555-0123",
  });

  const [notifications, setNotifications] = useState({
    service_reminder: true,
    crew_en_route: true,
    service_completed: true,
    payment_reminder: true,
    email_enabled: true,
    sms_enabled: false,
  });

  const [notifLoading, setNotifLoading] = useState(true);
  const [notifSaved, setNotifSaved] = useState(false);

  useEffect(() => {
    const account = JSON.parse(localStorage.getItem("trashcan_account") || "{}");
    if (account.id) {
      getNotificationPrefs({ data: { account_id: account.id } }).then((prefs: any) => {
        setNotifications({
          service_reminder: prefs.service_reminder,
          crew_en_route: prefs.crew_en_route,
          service_completed: prefs.service_completed,
          payment_reminder: prefs.payment_reminder,
          email_enabled: prefs.email_enabled,
          sms_enabled: prefs.sms_enabled,
        });
        setNotifLoading(false);
      }).catch(() => setNotifLoading(false));
    } else {
      setNotifLoading(false);
    }
  }, []);

  const handleNotifChange = async (key: string, value: boolean) => {
    const updated = { ...notifications, [key]: value };
    setNotifications(updated);
    setNotifSaved(false);
  };

  const saveNotifPrefs = async () => {
    const account = JSON.parse(localStorage.getItem("trashcan_account") || "{}");
    if (!account.id) return;
    try {
      await updateNotificationPrefs({ data: { account_id: account.id, ...notifications } });
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    } catch (e: any) {
      console.error("Failed to save notification prefs", e);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Settings</h2>
        <p className="mt-1 text-sm text-slate-500">
          Manage your account, notifications, and preferences.
        </p>
      </div>

      {/* Profile */}
      <div className="card mb-6">
        <h3 className="font-semibold text-slate-900">Profile</h3>
        <p className="mt-1 text-sm text-slate-500">Update your personal information.</p>
        <div className="mt-4 space-y-4 max-w-md">
          <div>
            <label className="label">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              className="input-field"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Phone</label>
            <input
              type="tel"
              className="input-field"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
          </div>
          <button className="btn-primary text-sm px-5 py-2.5">Save Changes</button>
        </div>
      </div>

      {/* Smart Notifications */}
      <div className="card mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-slate-900">🔔 Smart Notifications</h3>
            <p className="mt-1 text-sm text-slate-500">Choose what notifications you receive and how.</p>
          </div>
          <button onClick={saveNotifPrefs} className="btn-primary text-sm px-4 py-2">
            {notifSaved ? "✓ Saved" : "Save Preferences"}
          </button>
        </div>

        {notifLoading ? (
          <p className="mt-4 text-sm text-slate-400">Loading preferences...</p>
        ) : (
          <div className="mt-4 max-w-md">
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Notification Events</h4>
              {[
                { key: "service_reminder" as const, label: "Service Reminder", desc: "Reminder the night before trash day" },
                { key: "crew_en_route" as const, label: "Crew En Route", desc: "Alert when our crew is on the way" },
                { key: "service_completed" as const, label: "Service Completed", desc: "Confirmation with photo when done" },
                { key: "payment_reminder" as const, label: "Payment Reminder", desc: "Reminder before billing date" },
              ].map((n) => (
                <label key={n.key} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/50 p-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{n.label}</p>
                    <p className="text-xs text-slate-500">{n.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifications[n.key]}
                    onChange={() => handleNotifChange(n.key, !notifications[n.key])}
                    className="h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 space-y-3">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Delivery Method</h4>
              {[
                { key: "email_enabled" as const, label: "Email Notifications", desc: "Receive notifications via email" },
                { key: "sms_enabled" as const, label: "SMS Notifications", desc: "Receive text message alerts (standard rates apply)" },
              ].map((n) => (
                <label key={n.key} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/50 p-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{n.label}</p>
                    <p className="text-xs text-slate-500">{n.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifications[n.key]}
                    onChange={() => handleNotifChange(n.key, !notifications[n.key])}
                    className="h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Password */}
      <div className="card mb-6">
        <h3 className="font-semibold text-slate-900">Password</h3>
        <p className="mt-1 text-sm text-slate-500">Update your password.</p>
        <div className="mt-4 max-w-md space-y-4">
          <div>
            <label className="label">Current Password</label>
            <input type="password" className="input-field" placeholder="Enter current password" />
          </div>
          <div>
            <label className="label">New Password</label>
            <input type="password" className="input-field" placeholder="At least 8 characters" />
          </div>
          <button className="btn-primary text-sm px-5 py-2.5">Update Password</button>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-red-200 bg-red-50/50 p-6">
        <h3 className="font-semibold text-red-800">Danger Zone</h3>
        <p className="mt-1 text-sm text-red-600">
          Irreversible actions for your account.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="rounded-xl border-2 border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-all hover:bg-red-50">
            Pause All Services
          </button>
          <button className="rounded-xl border-2 border-red-400 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-all hover:bg-red-50">
            Delete Account
          </button>
        </div>
      </div>
    </div>
  );
}
