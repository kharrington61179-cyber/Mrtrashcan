import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { randomBytes, scryptSync } from "node:crypto";

const SALT_LEN = 32; const KEY_LEN = 64; const COST = 16384;
function hashPassword(pw: string): string {
  const salt = randomBytes(SALT_LEN).toString("hex");
  const hash = scryptSync(pw, salt, KEY_LEN, { cost: COST }).toString("hex");
  return `${salt}:${hash}`;
}

const signupRunner = createServerFn({ method: "POST" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const existing = await db`SELECT id FROM runners WHERE email = ${data.email}`;
    if (existing.length > 0) return { ok: false, error: "A runner account with this email already exists." };
    const passwordHash = hashPassword(data.password);
    const result = await db`INSERT INTO runners (name, email, phone, password_hash, vehicle, license_plate, status) VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash}, ${data.vehicle}, ${data.license_plate}, 'active') RETURNING id, name, email, phone, vehicle, license_plate, rating, total_routes, total_earnings, status`;
    const runner = result[0];
    await db`INSERT INTO accounts (name, email, phone, password_hash, role) VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash}, 'runner') ON CONFLICT (email) DO UPDATE SET role = 'runner' RETURNING id`;
    return { ok: true, runner: { id: runner.id, name: runner.name, email: runner.email, phone: runner.phone, vehicle: runner.vehicle, license_plate: runner.license_plate, rating: runner.rating, total_routes: runner.total_routes, total_earnings: runner.total_earnings, status: runner.status } };
  });

export const Route = createFileRoute("/runner/signup")({
  component: RunnerSignUp,
});

function RunnerSignUp() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", vehicle: "", licensePlate: "" });
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) { setStep(2); return; }

    setIsSubmitting(true);
    setError(null);
    try {
      const result = await signupRunner({
        data: {
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          vehicle: form.vehicle,
          license_plate: form.licensePlate,
        },
      });
      if (result.ok) {
        localStorage.setItem("trashcan_runner", JSON.stringify(result.runner));
        router.navigate({ to: "/runner" });
      } else {
        setError(result.error || "Signup failed. Please try again.");
      }
    } catch (e: any) {
      setError(e.message || "Signup failed. Please try again.");
    }
    setIsSubmitting(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-emerald-900 to-slate-900 py-12">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white">Become a Runner</h1>
          <p className="mt-1.5 text-sm text-slate-400">Join Mr. Trashcan's workforce. Earn on your schedule.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          {error && <div className="rounded-xl bg-red-500/20 border border-red-400/30 p-3"><p className="text-sm text-red-300">{error}</p></div>}

          {step === 1 && (
            <>
              <input type="text" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              <input type="email" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              <input type="tel" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              <input type="password" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Password (min 8 characters)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
            </>
          )}

          {step === 2 && (
            <>
              <input type="text" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Vehicle (e.g. Ford F-150)" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} required />
              <input type="text" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="License Plate" value={form.licensePlate} onChange={(e) => setForm({ ...form, licensePlate: e.target.value })} required />
              <div className="rounded-xl border border-slate-600 bg-slate-800 p-4 text-sm text-slate-400">
                <p>📋 By signing up, you agree to a background check and vehicle inspection.</p>
              </div>
            </>
          )}

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
            {step === 1 ? "Continue →" : isSubmitting ? "Creating Account..." : "Complete Signup →"}
          </button>

          {step === 2 && (
            <button type="button" onClick={() => setStep(1)} className="w-full text-sm text-slate-400 hover:text-white text-center py-2">← Back</button>
          )}
        </form>
      </div>
    </div>
  );
}
