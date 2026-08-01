import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/dashboard/history")({
  component: HistoryPage,
});

function HistoryPage() {
  const [filter, setFilter] = useState<"all" | "completed" | "scheduled">("all");

  const services = [
    { id: 6, date: "Jul 10, 2026", type: "Garbage & Recycling", status: "scheduled" as const, crewETA: "8:00 - 10:00 AM", hasPhotos: false },
    { id: 5, date: "Jul 3, 2026", type: "Garbage", status: "completed" as const, crewETA: "9:15 AM", hasPhotos: true },
    { id: 4, date: "Jun 26, 2026", type: "Garbage & Recycling", status: "completed" as const, crewETA: "8:45 AM", hasPhotos: true },
    { id: 3, date: "Jun 19, 2026", type: "Garbage", status: "completed" as const, crewETA: "9:30 AM", hasPhotos: true },
    { id: 2, date: "Jun 12, 2026", type: "Garbage & Recycling", status: "completed" as const, crewETA: "8:20 AM", hasPhotos: true },
    { id: 1, date: "Jun 5, 2026", type: "Garbage", status: "completed" as const, crewETA: "9:00 AM", hasPhotos: true },
  ];

  const filtered = filter === "all" ? services : services.filter((s) => s.status === filter);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Service History</h2>
        <p className="mt-1 text-sm text-slate-500">
          View past services, photo verification, and upcoming schedules.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-6 flex gap-2">
        {(["all", "completed", "scheduled"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all capitalize ${
              filter === f
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Service List */}
      <div className="space-y-3">
        {filtered.map((s) => (
          <div key={s.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-lg">
                🗑️
              </div>
              <div>
                <p className="font-medium text-slate-900">{s.type} Pickup</p>
                <p className="text-sm text-slate-500">{s.date}</p>
                <p className="text-xs text-slate-400">Crew: {s.crewETA}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {s.hasPhotos && (
                <button className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-all hover:bg-slate-50 hover:border-emerald-300">
                  <span>📸</span>
                  <span>View Photos</span>
                </button>
              )}
              <span className={s.status === "completed" ? "badge-green" : "badge-amber"}>
                {s.status === "completed" ? "Completed" : "Scheduled"}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Photo Verification Detail */}
      <div className="mt-8 card">
        <h3 className="text-lg font-semibold text-slate-900 mb-1">📸 Photo Verification</h3>
        <p className="text-sm text-slate-500 mb-4">
          Every service includes before and after photos with timestamps for your peace of mind.
        </p>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Before - Jul 3", time: "7:45 AM", status: "verified" as const },
            { label: "After - Jul 3", time: "9:20 AM", status: "verified" as const },
            { label: "Before - Jun 26", time: "7:30 AM", status: "verified" as const },
            { label: "After - Jun 26", time: "8:50 AM", status: "verified" as const },
          ].map((photo) => (
            <div key={photo.label} className="group relative rounded-xl border border-slate-200 bg-slate-50 p-4 text-center transition-all hover:border-emerald-300 hover:shadow-sm cursor-pointer">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-lg bg-emerald-100 text-2xl">
                📸
              </div>
              <p className="mt-2 text-xs font-medium text-slate-700">{photo.label}</p>
              <p className="text-xs text-slate-400">{photo.time}</p>
              <span className="badge-green mt-1 inline-block">Verified</span>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3">
          <div className="flex items-center gap-2">
            <span className="text-sm">🔒</span>
            <p className="text-xs text-amber-800">
              All photos are date & time stamped and securely stored. Download available for 90 days.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
