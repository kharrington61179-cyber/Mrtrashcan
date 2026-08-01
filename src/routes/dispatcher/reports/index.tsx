import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/dispatcher/reports/")({
  component: () => <div className="card"><h2 className="text-lg font-semibold text-slate-900">Daily Reports</h2><p className="mt-2 text-sm text-slate-500">End-of-day reports and route analytics.</p></div>,
});
