import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getDashboardData = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const [properties, subscriptions, services, upcomingService] = await Promise.all([
      db`SELECT COUNT(*)::int as cnt FROM properties WHERE account_id = ${data.account_id}`,
      db`SELECT COUNT(*)::int as cnt FROM subscriptions WHERE account_id = ${data.account_id}`,
      db`SELECT s.*, p.street_address FROM services s JOIN properties p ON p.id = s.property_id WHERE p.account_id = ${data.account_id} ORDER BY s.scheduled_date DESC LIMIT 5`,
      db`SELECT s.*, p.street_address, pl.name as plan_name FROM subscriptions sub JOIN services s ON s.subscription_id = sub.id JOIN properties p ON p.id = s.property_id JOIN plans pl ON pl.id = sub.plan_id WHERE sub.account_id = ${data.account_id} AND s.status = 'scheduled' ORDER BY s.scheduled_date ASC LIMIT 1`,
    ]);
    const photoCount = await db`SELECT COUNT(*)::int as cnt FROM service_photos sp JOIN services s ON s.id = sp.service_id JOIN properties p ON p.id = s.property_id WHERE p.account_id = ${data.account_id}`;
    return {
      propertyCount: properties[0].cnt, subscriptionCount: subscriptions[0].cnt, photoCount: photoCount[0].cnt,
      recentServices: services.map((r: any) => ({ ...r, scheduled_date: String(r.scheduled_date), created_at: String(r.created_at) })),
      upcomingService: upcomingService.length > 0 ? { ...upcomingService[0], scheduled_date: String(upcomingService[0].scheduled_date) } : null,
    };
  });

const getTrialStatus = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const rows = await db`SELECT status, trial_end FROM subscriptions WHERE account_id = ${data.account_id} AND status = 'trialing' ORDER BY created_at DESC LIMIT 1`;
    if (rows.length === 0) return null;
    const sub = rows[0];
    const trialEnd = sub.trial_end ? new Date(sub.trial_end) : null;
    const daysLeft = trialEnd ? Math.max(0, Math.ceil((trialEnd.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0;
    return { status: sub.status, trial_end: trialEnd ? trialEnd.toISOString() : null, days_remaining: daysLeft };
  });

export const Route = createFileRoute("/dashboard/")({
  component: DashboardHome,
});

function DashboardHome() {
  const [data, setData] = useState<any>(null);
  const [trial, setTrial] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const load = async () => {
      const accountStr = localStorage.getItem("trashcan_account");
      const token = localStorage.getItem("trashcan_token");
      if (!token || !accountStr) {
        router.navigate({ to: "/signin" });
        return;
      }
      const account = JSON.parse(accountStr);
      if (!account.id) {
        router.navigate({ to: "/signin" });
        return;
      }
      try {
        const [result, trialResult] = await Promise.all([
          getDashboardData({ account_id: account.id }),
          getTrialStatus({ account_id: account.id }).catch(() => null),
        ]);
        setData(result);
        setTrial(trialResult);
      } catch (err) {
        console.error("Failed to load dashboard", err);
      }
      setLoading(false);
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <svg className="h-8 w-8 animate-spin text-emerald-600" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }

  const stats = [
    { label: "My Properties", value: String(data?.propertyCount || 0), icon: "🏠", color: "bg-emerald-50 text-emerald-700" },
    { label: "Active Subscriptions", value: String(data?.subscriptionCount || 0), icon: "🔔", color: "bg-purple-50 text-purple-700" },
    { label: "Photos Verified", value: String(data?.photoCount || 0), icon: "📸", color: "bg-blue-50 text-blue-700" },
  ];

  return (
    <div className="space-y-6">
      {/* Trial Status Banner */}
      {trial && (
        <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-amber-100/50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🎉</span>
              <div>
                <p className="text-sm font-semibold text-amber-800">Trial Active — {trial.days_remaining} days remaining</p>
                <p className="text-xs text-amber-600">Your 14-day free trial is active. No charges yet.</p>
              </div>
            </div>
            <Link to="/dashboard/billing" className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">
              Upgrade to Paid
            </Link>
          </div>
        </div>
      )}

      {/* Welcome */}
      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Welcome back{data ? "!" : ""}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Here's an overview of your Mr. Trashcan account.
            </p>
          </div>
          <Link to="/dashboard/settings" className="btn-ghost text-sm">Settings</Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className={`card text-center p-4 ${s.color}`}>
            <span className="text-2xl">{s.icon}</span>
            <p className="mt-2 text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Upcoming Service */}
      {data?.upcomingService && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-slate-900">Upcoming Service</h3>
            <span className="badge-green">Scheduled</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-xl">🗑️</div>
            <div>
              <p className="font-medium text-slate-900">{data.upcomingService.street_address}</p>
              <p className="text-sm text-slate-500">
                {new Date(data.upcomingService.scheduled_date).toLocaleDateString("en-US", {
                  weekday: "long", month: "long", day: "numeric",
                })}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Recent Services */}
      {data?.recentServices && data.recentServices.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-slate-900 mb-4">Recent Services</h3>
          <div className="space-y-3">
            {data.recentServices.map((s: any) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg text-base ${
                    s.status === "completed" ? "bg-emerald-100" : "bg-slate-100"
                  }`}>
                    {s.status === "completed" ? "✅" : "⏳"}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{s.street_address}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(s.scheduled_date).toLocaleDateString()} • {s.service_type}
                    </p>
                  </div>
                </div>
                <span className={s.status === "completed" ? "badge-green" : "badge-amber"}>
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
