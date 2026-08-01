import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/customers/")({
  component: () => (
    <div className="card">
      <h2 className="text-lg font-semibold text-slate-900">All Customers</h2>
      <p className="mt-2 text-sm text-slate-500">Customer management, search, and filtering coming soon.</p>
    </div>
  ),
});
