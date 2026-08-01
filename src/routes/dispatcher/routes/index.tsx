import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/dispatcher/routes/")({
  component: () => <div className="card"><h2 className="text-lg font-semibold text-slate-900">Route Management</h2><p className="mt-2 text-sm text-slate-500">Create, edit, and manage all routes.</p></div>,
});
