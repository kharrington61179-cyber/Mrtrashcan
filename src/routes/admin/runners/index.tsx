import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/runners/")({
  component: () => (
    <div className="card">
      <h2 className="text-lg font-semibold text-slate-900">Runner Management</h2>
      <p className="mt-2 text-sm text-slate-500">Runner management, approval, and monitoring coming soon.</p>
    </div>
  ),
});
