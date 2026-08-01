import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/photos")({
  component: PhotosPage,
});

function PhotosPage() {
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const photoSets = [
    {
      id: 1,
      date: "July 3, 2026",
      address: "123 Main St, Portland",
      type: "Garbage Pickup",
      before: { label: "Before", time: "7:45 AM" },
      after: { label: "After", time: "9:20 AM" },
      verified: true,
    },
    {
      id: 2,
      date: "June 26, 2026",
      address: "123 Main St, Portland",
      type: "Garbage & Recycling",
      before: { label: "Before", time: "7:30 AM" },
      after: { label: "After", time: "8:50 AM" },
      verified: true,
    },
    {
      id: 3,
      date: "June 19, 2026",
      address: "123 Main St, Portland",
      type: "Garbage Pickup",
      before: { label: "Before", time: "8:00 AM" },
      after: { label: "After", time: "9:30 AM" },
      verified: true,
    },
    {
      id: 4,
      date: "June 12, 2026",
      address: "123 Main St, Portland",
      type: "Garbage & Recycling",
      before: { label: "Before", time: "7:15 AM" },
      after: { label: "After", time: "8:40 AM" },
      verified: true,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-12 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
            📸 Photo Verification
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Every service, documented
          </h1>
          <p className="mt-3 text-lg text-slate-600 max-w-2xl mx-auto">
            We capture before and after photos with date & time stamps for every
            service. Here's proof that your bins are handled with care.
          </p>
        </div>

        {/* Photo Grid */}
        <div className="grid gap-8 md:grid-cols-2">
          {photoSets.map((set) => (
            <div
              key={set.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:shadow-md"
            >
              {/* Header */}
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{set.type}</p>
                  <p className="text-xs text-slate-500">{set.address}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-700">
                    {set.date}
                  </p>
                  <span className="badge-green mt-1 inline-block text-[10px]">
                    Verified ✓
                  </span>
                </div>
              </div>

              {/* Before / After Photos */}
              <div className="grid grid-cols-2 gap-3">
                <div
                  className="group relative cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-4 text-center transition-all hover:border-emerald-300 hover:shadow-sm"
                  onClick={() => setSelectedPhoto(`${set.id}-before`)}
                >
                  <div className="mx-auto flex h-28 w-full items-center justify-center rounded-lg bg-emerald-100 text-4xl sm:h-36">
                    🗑️
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-medium text-slate-700">
                      {set.before.label}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {set.before.time}
                    </p>
                  </div>
                </div>
                <div
                  className="group relative cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-4 text-center transition-all hover:border-emerald-300 hover:shadow-sm"
                  onClick={() => setSelectedPhoto(`${set.id}-after`)}
                >
                  <div className="mx-auto flex h-28 w-full items-center justify-center rounded-lg bg-emerald-100 text-4xl sm:h-36">
                    ✅
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-medium text-slate-700">
                      {set.after.label}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {set.after.time}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Security Notice */}
        <div className="mx-auto mt-10 max-w-lg rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <p className="text-sm text-emerald-800">
            🔒 All photos are date & time stamped, encrypted in transit, and
            securely stored for 90 days. Download available anytime from your
            dashboard.
          </p>
        </div>

        {/* CTA */}
        <div className="mt-10 text-center">
          <Link
            to="/signup"
            className="btn-primary text-base px-8 py-3"
          >
            Get Photo-Verified Service
            <svg
              className="ml-2 h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
              />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  );
}
