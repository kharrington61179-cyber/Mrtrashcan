import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/dispatcher/signin")({ component: DispSignIn });

function apiAuth(action: string, data: Record<string, any>) {
  return fetch(`/api/auth/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).then(r => r.json());
}

function DispSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setIsSubmitting(true); setError(null);
    try {
      const result = await apiAuth("signin", { email, password });
      if (result.ok && result.token) {
        localStorage.setItem("trashcan_token", result.token);
        localStorage.setItem("trashcan_account", JSON.stringify(result.account));
        router.navigate({ to: "/dispatcher" });
      } else {
        setError(result.error || "Invalid email or password.");
      }
    } catch (err: any) {
      setError(err?.message || "Connection error. Try again.");
    }
    setIsSubmitting(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-blue-900 to-blue-800 py-12">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500 text-white text-2xl font-bold shadow-lg">📡</div>
          <h1 className="mt-4 text-2xl font-bold text-white">Dispatcher Portal</h1>
          <p className="mt-1.5 text-sm text-blue-200">Field operations & route management</p>
        </div>
        <form onSubmit={handleSubmit} className="mt-8">
          {error && <div className="mb-4 rounded-xl bg-red-500/20 border border-red-400/30 p-3"><p className="text-sm text-red-300">{error}</p></div>}
          <div className="space-y-4">
            <input type="email" className="w-full rounded-xl border border-blue-600 bg-blue-800 px-4 py-3 text-sm text-white placeholder-blue-300 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/20" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" className="w-full rounded-xl border border-blue-600 bg-blue-800 px-4 py-3 text-sm text-white placeholder-blue-300 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/20" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" disabled={isSubmitting} className="mt-6 w-full rounded-xl bg-blue-500 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}