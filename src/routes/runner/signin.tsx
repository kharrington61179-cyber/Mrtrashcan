import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/runner/signin")({ component: RunnerSignIn });

function apiAuthRunner(action: string, data: Record<string, any>) {
  return fetch(`/api/auth/runner/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).then(r => r.json());
}

function RunnerSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setIsSubmitting(true); setError(null);
    try {
      const result = await apiAuthRunner("signin", { email, password });
      if (result.ok) {
        localStorage.setItem("trashcan_runner", JSON.stringify(result.runner));
        router.navigate({ to: "/runner" });
      } else setError(result.error || "Invalid email or password.");
    } catch (err: any) { setError(err?.message || "Something went wrong."); }
    setIsSubmitting(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-emerald-900 to-slate-900 py-12">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white text-2xl font-bold shadow-lg">🏃</div>
          <h1 className="mt-4 text-2xl font-bold text-white">Runner Sign In</h1>
          <p className="mt-1.5 text-sm text-slate-400">Access your Mr. Trashcan runner portal.</p>
        </div>
        <form onSubmit={handleSubmit} className="mt-8">
          {error && <div className="mb-4 rounded-xl bg-red-500/20 border border-red-400/30 p-3"><p className="text-sm text-red-300">{error}</p></div>}
          <div className="space-y-4">
            <input type="email" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-primary w-full mt-6">
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>
        <div className="mt-6 text-center">
          <Link to="/runner/signup" className="text-sm text-slate-400 hover:text-emerald-400">Create runner account →</Link>
        </div>
      </div>
    </div>
  );
}