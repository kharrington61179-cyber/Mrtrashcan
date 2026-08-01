import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/dashboard/billing")({
  component: BillingPage,
});

function BillingPage() {
  const [billingCycle, setBillingCycle] = useState<"weekly" | "monthly">("weekly");

  const invoices = [
    { id: "INV-2026-07-01", date: "Jul 1, 2026", amount: "$15.00", status: "paid" as const, plan: "Back & Forth (Weekly)" },
    { id: "INV-2026-06-01", date: "Jun 1, 2026", amount: "$15.00", status: "paid" as const, plan: "Back & Forth (Weekly)" },
    { id: "INV-2026-05-01", date: "May 1, 2026", amount: "$15.00", status: "paid" as const, plan: "Back & Forth (Weekly)" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Billing & Subscription</h2>
        <p className="mt-1 text-sm text-slate-500">
          Manage your payment methods, billing cycle, and view invoices.
        </p>
      </div>

      {/* Current Plan */}
      <div className="card mb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="badge-green">Active Plan</span>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">Back & Forth Service</h3>
            <p className="text-sm text-slate-500">
              <span className="font-medium text-slate-700">$15.00</span> / week — Next billing: Jul 10, 2026
            </p>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary text-sm px-4 py-2">Change Plan</button>
            <button className="btn-ghost text-sm px-3 py-2 text-red-600 hover:text-red-700 hover:bg-red-50">Cancel</button>
          </div>
        </div>
      </div>

      {/* Billing Cycle */}
      <div className="card mb-6">
        <h3 className="font-semibold text-slate-900">Billing Cycle</h3>
        <p className="mt-1 text-sm text-slate-500">Choose how often you'd like to be billed.</p>
        <div className="mt-4 flex gap-3">
          <button
            onClick={() => setBillingCycle("weekly")}
            className={`flex-1 rounded-xl border-2 p-4 text-center transition-all ${
              billingCycle === "weekly"
                ? "border-emerald-600 bg-emerald-50/50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="text-base font-semibold text-slate-900">Weekly</div>
            <div className="text-sm text-slate-500">$15.00 / week</div>
          </button>
          <button
            onClick={() => setBillingCycle("monthly")}
            className={`flex-1 rounded-xl border-2 p-4 text-center transition-all ${
              billingCycle === "monthly"
                ? "border-emerald-600 bg-emerald-50/50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="text-base font-semibold text-slate-900">Monthly</div>
            <div className="text-sm text-slate-500">$49.00 / month</div>
            <span className="badge-green mt-1 inline-block">Save $11</span>
          </button>
        </div>
      </div>

      {/* Payment Method */}
      <div className="card mb-6">
        <h3 className="font-semibold text-slate-900">Payment Methods</h3>
        <p className="mt-1 text-sm text-slate-500">Your saved payment methods.</p>
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex items-center gap-3">
              <span className="text-xl">💳</span>
              <div>
                <p className="text-sm font-medium text-slate-900">•••• 4242</p>
                <p className="text-xs text-slate-500">Expires 12/27</p>
              </div>
              <span className="badge-green text-[10px]">Default</span>
            </div>
            <button className="text-xs font-medium text-emerald-600 hover:text-emerald-700">Edit</button>
          </div>
        </div>
        <button className="mt-3 text-sm font-medium text-emerald-600 hover:text-emerald-700">
          + Add payment method
        </button>
      </div>

      {/* Payment Methods Supported */}
      <div className="card mb-6">
        <h3 className="font-semibold text-slate-900">Accepted Payment Methods</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {[
            { icon: "💳", label: "Credit/Debit Card" },
            { icon: "🍎", label: "Apple Pay" },
            { icon: "G", label: "Google Pay" },
            { icon: "💵", label: "Cash App Pay" },
          ].map((m) => (
            <div key={m.label} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-base">{m.icon}</span>
              <span className="text-xs font-medium text-slate-600">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Invoice History */}
      <div className="card">
        <h3 className="font-semibold text-slate-900">Invoice History</h3>
        <p className="mt-1 text-sm text-slate-500">View and download past invoices.</p>
        <div className="mt-4 space-y-2">
          {invoices.map((inv) => (
            <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-3">
              <div>
                <p className="text-sm font-medium text-slate-900">{inv.id}</p>
                <p className="text-xs text-slate-500">{inv.date} — {inv.plan}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-900">{inv.amount}</span>
                <span className="badge-green">Paid</span>
                <button className="text-xs font-medium text-emerald-600 hover:text-emerald-700">Download</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
