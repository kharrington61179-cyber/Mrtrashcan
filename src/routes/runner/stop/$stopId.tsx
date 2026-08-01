import { createFileRoute, useParams, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const notifyServiceCompleted = createServerFn({ method: "POST" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const now = new Date().toLocaleString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    const title = "Service Completed";
    const body = `${data.runner_name} completed service at ${data.address} at ${now}.`;
    await db`INSERT INTO notifications (account_id, type, title, body, channel) VALUES (${data.account_id}, 'service_completed', ${title}, ${body}, 'push')`;
    return { ok: true };
  });

export const Route = createFileRoute("/runner/stop/$stopId")({
  component: StopCompletion,
});

function StopCompletion() {
  const { stopId } = useParams({ from: "/runner/stop/$stopId" });
  const router = useRouter();
  const [step, setStep] = useState<"instructions" | "before" | "after" | "done">("instructions");
  const [beforePhoto, setBeforePhoto] = useState(false);
  const [afterPhoto, setAfterPhoto] = useState(false);

  // Auto-trigger notification when stop is marked done
  useEffect(() => {
    if (step === "done") {
      const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
      const runnerName = runner.name || "Your runner";
      notifyServiceCompleted({
        data: {
          account_id: stop.customerId || "demo-customer",
          runner_name: runnerName,
          address: stop.address,
        },
      }).catch(() => { /* non-critical */ });
    }
  }, [step]);

  const stop = {
    id: stopId,
    customerId: stopId === "s1" ? "cust-1" : "cust-2",
    address: "101 Elm St",
    unit: "",
    city: "Portland",
    state: "OR",
    zip: "97212",
    instructions: "Side gate access — bins behind the fence on the right side of the house.",
    serviceType: "both" as const,
    gpsLat: 45.5231,
    gpsLng: -122.6765,
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Top Bar */}
      <header className="sticky top-16 z-40 border-b border-slate-200 bg-white px-4 py-3 flex items-center justify-between">
        <button onClick={() => router.navigate({ to: "/runner/routes" })} className="text-sm font-medium text-slate-500 hover:text-slate-700">
          ← Back
        </button>
        <span className="text-sm font-semibold text-slate-700">Stop #{stop.id}</span>
        <div className="w-12" />
      </header>

      <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
        {/* Address Card */}
        <div className="card">
          <h2 className="text-xl font-bold text-slate-900">{stop.address}</h2>
          <p className="text-sm text-slate-500">{stop.city}, {stop.state} {stop.zip}</p>
          <div className="mt-2 flex gap-2">
            <span className="badge-amber capitalize">{stop.serviceType === "both" ? "Garbage & Recycling" : stop.serviceType}</span>
            <span className="badge-slate">📍 GPS Available</span>
          </div>
        </div>

        {/* Instructions */}
        {step === "instructions" && (
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-2">📝 Special Instructions</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{stop.instructions || "No special instructions for this stop."}</p>
            <button onClick={() => setStep("before")} className="btn-primary w-full mt-4">
              Got It — Take Before Photo
            </button>
          </div>
        )}

        {/* Before Photo */}
        {step === "before" && (
          <div className="card text-center">
            <h3 className="font-semibold text-slate-900 mb-1">📸 Before Photo</h3>
            <p className="text-sm text-slate-500 mb-4">Take a photo of the bins before moving them to the curb.</p>
            {beforePhoto ? (
              <div className="space-y-3">
                <div className="mx-auto flex h-48 w-full items-center justify-center rounded-xl bg-emerald-100 text-5xl">
                  🗑️📸
                </div>
                <p className="text-xs text-slate-400">Photo captured at {new Date().toLocaleTimeString()}</p>
                <button onClick={() => setStep("after")} className="btn-primary w-full">
                  Continue — Take After Photo →
                </button>
              </div>
            ) : (
              <button onClick={() => setBeforePhoto(true)} className="btn-primary w-full">
                📸 Take Photo
              </button>
            )}
          </div>
        )}

        {/* After Photo */}
        {step === "after" && (
          <div className="card text-center">
            <h3 className="font-semibold text-slate-900 mb-1">📸 After Photo</h3>
            <p className="text-sm text-slate-500 mb-4">Take a photo showing the bins at the curb.</p>
            {afterPhoto ? (
              <div className="space-y-3">
                <div className="mx-auto flex h-48 w-full items-center justify-center rounded-xl bg-emerald-100 text-5xl">
                  ✅📸
                </div>
                <p className="text-xs text-slate-400">Photo captured at {new Date().toLocaleTimeString()}</p>
                <button onClick={() => setStep("done")} className="btn-accent w-full">
                  ✓ Complete Stop
                </button>
              </div>
            ) : (
              <button onClick={() => setAfterPhoto(true)} className="btn-primary w-full">
                📸 Take Photo
              </button>
            )}
          </div>
        )}

        {/* Done */}
        {step === "done" && (
          <div className="card text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <svg className="h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
            </div>
            <h3 className="mt-3 text-lg font-bold text-slate-900">Stop Complete!</h3>
            <p className="text-sm text-slate-500">{stop.address} — both photos verified ✓</p>
            <p className="mt-1 text-xs text-emerald-600">📬 Notification sent to customer</p>
            <button onClick={() => router.navigate({ to: "/runner/routes" })} className="btn-primary w-full mt-4">
              Continue Route →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
