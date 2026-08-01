import { createFileRoute, Link, Outlet, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/dispatcher")({
  component: DispatcherLayout,
});

const tabs = [
  { path: "/dispatcher", label: "Live Map", icon: "🗺️", exact: true },
  { path: "/dispatcher/routes", label: "Routes", icon: "📋" },
  { path: "/dispatcher/runners", label: "Runners", icon: "🏃" },
  { path: "/dispatcher/issues", label: "Issues", icon: "⚠️" },
  { path: "/dispatcher/reports", label: "Reports", icon: "📊" },
];

function DispatcherLayout() {
  const location = useLocation();
  const router = useRouter();
  const [disp, setDisp] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("trashcan_dispatcher");
    if (stored) {
      try { setDisp(JSON.parse(stored)); } catch { /* ignore */ }
    }
    setLoading(false);
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem("trashcan_dispatcher");
    router.navigate({ to: "/" });
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><p className="text-slate-500">Loading...</p></div>;
  }

  if (!disp) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center max-w-sm px-4">
          <span className="text-5xl">📡</span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Dispatcher Portal</h1>
          <p className="mt-2 text-sm text-slate-500">The operations command center. Sign in to manage routes and runners.</p>
          <Link to="/dispatcher/signin" className="btn-primary mt-6 w-full">Sign In</Link>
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
      {/* Dispatcher Header */}
      <header className="sticky top-16 z-40 border-b border-slate-200 bg-indigo-900 text-white">
        <div className="mx-auto max-w-7xl flex items-center justify-between px-4 py-3">
          <div>
            <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wide">Dispatch</span>
            <h1 className="text-lg font-bold">Mr. Trashcan Ops</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live
            </span>
            <span className="text-sm font-medium text-indigo-200">{disp.name}</span>
            <button onClick={handleSignOut} className="text-xs font-medium text-indigo-400 hover:text-red-400">Sign Out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* Tab Navigation */}
        <div className="mb-6 flex gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm overflow-x-auto">
          {tabs.map((tab) => (
            <Link
              key={tab.path}
              to={tab.path as any}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-center text-sm font-medium transition-all ${
                isActive(tab) ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <span className="mr-1 hidden sm:inline">{tab.icon}</span>
              {tab.label}
            </Link>
          ))}
        </div>

        <Outlet />
      </div>
    </div>
  );
}
