import { createFileRoute, Link, Outlet, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

const tabs = [
  { path: "/dashboard", label: "Overview", icon: "📊", exact: true },
  { path: "/dashboard/properties", label: "Properties", icon: "🏠" },
  { path: "/dashboard/history", label: "History", icon: "📋" },
  { path: "/dashboard/billing", label: "Billing", icon: "💳" },
  { path: "/dashboard/settings", label: "Settings", icon: "⚙️" },
];

function DashboardLayout() {
  const location = useLocation();
  const router = useRouter();
  const [account, setAccount] = useState<{ id: string; name: string; email: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("trashcan_token");
      if (!token) {
        router.navigate({ to: "/signin" });
        return;
      }
      try {
        const stored = localStorage.getItem("trashcan_account");
        if (!stored) {
          localStorage.removeItem("trashcan_token");
          router.navigate({ to: "/signin" });
          return;
        }
        setAccount(JSON.parse(stored));
      } catch {
        router.navigate({ to: "/signin" });
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem("trashcan_token");
    localStorage.removeItem("trashcan_account");
    router.navigate({ to: "/" });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <svg className="h-8 w-8 animate-spin text-emerald-600" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="text-sm text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const isActive = (tab: typeof tabs[0]) => {
    if (tab.exact) return location.pathname === tab.path;
    return location.pathname.startsWith(tab.path);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Dashboard Header */}
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">
              Welcome back, {account?.name?.split(" ")[0] || "there"}!
            </p>
          </div>
          <button onClick={handleSignOut} className="btn-ghost text-sm self-start">
            Sign Out
          </button>
        </div>

        {/* Account context for children */}
        {account && (
          <input type="hidden" id="dashboard-account-id" value={account.id} />
        )}

        {/* Tab Navigation */}
        <div className="mb-8 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {tabs.map((tab) => (
            <Link
              key={tab.path}
              to={tab.path as any}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-all ${
                isActive(tab)
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </Link>
          ))}
        </div>

        <Outlet context={{ account }} />
      </div>
    </div>
  );
}
