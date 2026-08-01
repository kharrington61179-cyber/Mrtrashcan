import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/dispatcher/issues/")({
  component: () => <div className="card"><h2 className="text-lg font-semibold text-slate-900">Customer Issues</h2><p className="mt-2 text-sm text-slate-500">Track and resolve customer issues and missed stops.</p></div>,
});
