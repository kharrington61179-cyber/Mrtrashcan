import { createFileRoute, Link, Outlet, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/runner")({
  component: RunnerLayout,
});

const tabs = [
  { path: "/runner", label: "Dashboard", icon: "📊", exact: true },
  { path: "/runner/routes", label: "Available", icon: "🗺️" },
  { path: "/runner/my-routes", label: "My Routes", icon: "📍" },
  { path: "/runner/earnings", label: "Earnings", icon: "💰" },
  { path: "/runner/profile", label: "Profile", icon: "👤" },
];

function RunnerLayout() {
  const location = useLocation();
  const router = useRouter();
  const [runner, setRunner] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("trashcan_runner");
    if (stored) {
      try { setRunner(JSON.parse(stored)); } catch { /* ignore */ }
    }
    setLoading(false);
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem("trashcan_runner");
    router.navigate({ to: "/" });
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><p className="text-slate-500">Loading...</p></div>;
  }

  if (!runner) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center max-w-sm px-4">
          <span className="text-5xl">🏃</span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Runner Portal</h1>
          <p className="mt-2 text-sm text-slate-500">Sign in to access your routes, stops, and earnings.</p>
          <Link to="/runner/signin" className="btn-primary mt-6 w-full">Sign In</Link>
          <Link to="/runner/signup" className="block mt-3 text-sm font-medium text-emerald-600 hover:text-emerald-700">Create Runner Account</Link>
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
      {/* Runner Header */}
      <header className="sticky top-16 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl flex items-center justify-between px-4 py-3">
          <div>
            <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wide">Runner</span>
            <h1 className="text-lg font-bold text-slate-900">Mr. Trashcan</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-slate-700">{runner.name}</span>
            <button onClick={handleSignOut} className="text-xs font-medium text-slate-400 hover:text-red-500">Sign Out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6">
        {/* Tab Navigation */}
        <div className="mb-6 flex gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {tabs.map((tab) => (
            <Link
              key={tab.path}
              to={tab.path as any}
              className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium transition-all ${
                isActive(tab) ? "bg-emerald-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100"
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
