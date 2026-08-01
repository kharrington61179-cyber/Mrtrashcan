import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, useEffect } from "react";

export const Route = createFileRoute("/signin")({ component: SignInPage });

function apiAuth(action: string, data: Record<string, any>) {
  return fetch(`/api/auth/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).then(r => r.json());
}

function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if ((window as any).google) {
      (window as any).google.accounts.id.initialize({
        client_id: "YOUR_GOOGLE_CLIENT_ID",
        callback: async (response: any) => {
          console.log("Google sign-in:", response.credential);
          try {
            const result = await apiAuth("signin", { email: "", password: "", google_token: response.credential });
            if (result.ok) {
              localStorage.setItem("trashcan_token", result.token);
              localStorage.setItem("trashcan_account", JSON.stringify(result.account));
              router.navigate({ to: "/dashboard" });
            }
          } catch (e) { console.error(e); }
        },
      });
      (window as any).google.accounts.id.renderButton(
        document.getElementById("google-signin-btn"),
        { theme: "outline", size: "large", width: 240, text: "signin_with" }
      );
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setIsSubmitting(true); setError(null);
    try {
      const result = await apiAuth("signin", { email, password });
      if (result.ok && result.token) {
        localStorage.setItem("trashcan_token", result.token);
        localStorage.setItem("trashcan_account", JSON.stringify(result.account));
        router.navigate({ to: "/dashboard" });
      } else setError(result.error || "Invalid email or password.");
    } catch (err: any) { setError(err?.message || "Something went wrong."); }
    setIsSubmitting(false);
  };

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center bg-gradient-to-b from-emerald-50/50 to-white py-12 sm:py-20">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white text-2xl font-bold shadow-sm">M</div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="mt-1.5 text-sm text-slate-500">Sign in to your Mr. Trashcan account.</p>
        </div>
        <form onSubmit={handleSubmit} className="mt-8">
          {error && <div className="mb-4 animate-fade-in-up rounded-xl bg-red-50 border border-red-200 p-3"><p className="text-sm text-red-700">{error}</p></div>}
          <div className="space-y-4">
            <div><label className="label">Email</label><input type="email" className="input-field" placeholder="jane@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div><div className="flex items-center justify-between"><label className="label">Password</label><button type="button" className="text-xs font-medium text-emerald-600 hover:text-emerald-700">Forgot password?</button></div><input type="password" className="input-field" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          </div>
          <div className="mt-4 border-t border-slate-200 pt-4">
            <div id="google-signin-btn" className="flex justify-center"></div>
            <p className="mt-3 text-center text-xs text-slate-400">or sign in with email</p>
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-primary mt-6 w-full">{isSubmitting ? "Signing in..." : "Sign In"}</button>
        </form>
        <div className="mt-6 text-center"><p className="text-sm text-slate-500">Don't have an account? <Link to="/signup" className="font-medium text-emerald-600 hover:text-emerald-700">Get started</Link></p></div>
      </div>
    </div>
  );
}