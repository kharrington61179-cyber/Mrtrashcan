import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/dashboard/properties")({
  component: PropertiesPage,
});

function PropertiesPage() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [properties] = useState([
    {
      id: 1,
      address: "123 Main St",
      city: "Portland",
      state: "OR",
      zip: "97201",
      isPrimary: true,
      plan: "Back & Forth",
      garbageDay: "Wednesday",
      status: "active" as const,
    },
  ]);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My Properties</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your properties and service addresses.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn-primary text-sm px-4 py-2.5"
        >
          <svg className="mr-1.5 h-4 w-4 inline" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add Property
        </button>
      </div>

      {/* Add Property Form */}
      {showAddForm && (
        <div className="mb-6 animate-fade-in-up rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 shadow-sm">
          <h3 className="font-semibold text-slate-900">Add Another Property</h3>
          <p className="mt-1 text-sm text-slate-500">
            Add a vacation home, rental property, or family member's address.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Street Address</label>
              <input type="text" className="input-field" placeholder="456 Oak Ave" />
            </div>
            <div>
              <label className="label">City</label>
              <input type="text" className="input-field" placeholder="Portland" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">State</label>
                <select className="input-field">
                  <option>OR</option>
                </select>
              </div>
              <div>
                <label className="label">ZIP</label>
                <input type="text" className="input-field" placeholder="97201" />
              </div>
            </div>
            <div>
              <label className="label">Relationship</label>
              <select className="input-field">
                <option value="self">My Property</option>
                <option value="vacation">Vacation Home</option>
                <option value="rental">Rental Property</option>
                <option value="family">Family Member</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Trash Pickup Day</label>
              <select className="input-field">
                {["Monday","Tuesday","Wednesday","Thursday","Friday"].map(d => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <button className="btn-primary text-sm px-5 py-2.5">Add Property</button>
            <button onClick={() => setShowAddForm(false)} className="btn-ghost text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* Property List */}
      <div className="space-y-4">
        {properties.map((p) => (
          <div key={p.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-xl">
                🏠
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{p.address}</span>
                  {p.isPrimary && <span className="badge-green">Primary</span>}
                </div>
                <p className="text-sm text-slate-500">
                  {p.city}, {p.state} {p.zip}
                </p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <span className="badge-blue">{p.plan}</span>
                  <span className="badge-slate">Trash day: {p.garbageDay}</span>
                  <span className="badge-green">{p.status}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2 sm:flex-shrink-0">
              <button className="btn-ghost text-xs px-3 py-1.5">Edit</button>
              <button className="btn-ghost text-xs px-3 py-1.5 text-red-600 hover:text-red-700 hover:bg-red-50">Remove</button>
            </div>
          </div>
        ))}
      </div>

      {properties.length === 0 && !showAddForm && (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 p-12 text-center">
          <span className="text-4xl">🏠</span>
          <p className="mt-3 text-lg font-medium text-slate-900">No properties yet</p>
          <p className="mt-1 text-sm text-slate-500">Add your first property to get started.</p>
          <button onClick={() => setShowAddForm(true)} className="btn-primary mt-4">
            Add Property
          </button>
        </div>
      )}
    </div>
  );
}
