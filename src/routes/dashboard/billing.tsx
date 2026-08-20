import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { useState, useEffect } from "react";

// Price ID mapping: plan_slug + billing_cycle → Stripe price_id
const PRICE_IDS: Record<string, Record<string, string>> = {
  "trash-can-retrieval": {
    weekly: "price_1Tyxc9DBjFR6D8fg3cgEuhzj",
    monthly: "price_1Tyxc9DBjFR6D8fgyQuYBamq",
  },
  "back-and-forth": {
    weekly: "price_1Tyxc9DBjFR6D8fgzW7VDNHm",
    monthly: "price_1TyxcADBjFR6D8fg3MU67LJG",
  },
  "apartment-valet": {
    weekly: "price_1TyxcADBjFR6D8fgWEYuK3NS",
    monthly: "price_1TyxcADBjFR6D8fgiddFbB8K",
  },
};

// ─── Server functions ───

const getBillingData = createServerFn({ method: "GET" })
  .validator((d: { accountId: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const subs = await db`
      SELECT s.id, s.status, s.billing_cycle, s.current_period_end, s.trial_end,
             s.stripe_subscription_id, s.plan_id, p.name as plan_name, p.slug as plan_slug,
             p.weekly_price, p.monthly_price
      FROM subscriptions s
      JOIN plans p ON s.plan_id = p.id
      WHERE s.account_id = ${data.accountId}::uuid
      ORDER BY s.created_at DESC LIMIT 1
    `;
    if (subs.length === 0) return { subscription: null, invoices: [] };

    const inv = await db`
      SELECT id, amount_cents, currency, status, due_date, paid_at, period_start, period_end
      FROM invoices
      WHERE subscription_id = ${subs[0].id}::uuid
      ORDER BY created_at DESC LIMIT 20
    `;

    return {
      subscription: {
        id: subs[0].id,
        planId: subs[0].plan_id,
        status: subs[0].status,
        billingCycle: subs[0].billing_cycle,
        currentPeriodEnd: subs[0].current_period_end,
        trialEnd: subs[0].trial_end,
        stripeSubscriptionId: subs[0].stripe_subscription_id,
        planName: subs[0].plan_name,
        planSlug: subs[0].plan_slug,
        weeklyPrice: subs[0].weekly_price,
        monthlyPrice: subs[0].monthly_price,
      },
      invoices: inv.map((i: any) => ({
        id: i.id,
        amountCents: i.amount_cents,
        currency: i.currency,
        status: i.status,
        dueDate: i.due_date,
        paidAt: i.paid_at,
        periodStart: i.period_start,
        periodEnd: i.period_end,
      })),
    };
  });

export const Route = createFileRoute("/dashboard/billing")({
  component: BillingPage,
});

function getStripePriceId(planSlug: string, billingCycle: string): string | null {
  return PRICE_IDS[planSlug]?.[billingCycle] || null;
}

function BillingPage() {
  const [accountId, setAccountId] = useState<string | null>(null);
  const [billingData, setBillingData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [selectedBillingCycle, setSelectedBillingCycle] = useState<"weekly" | "monthly">("weekly");
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("mrtrashcan_user");
    if (stored) {
      try {
        const u = JSON.parse(stored);
        setAccountId(u.id);
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (!accountId) { setLoading(false); return; }
    getBillingData({ data: { accountId } })
      .then((d: any) => {
        setBillingData(d);
        if (d.subscription?.billingCycle) {
          setSelectedBillingCycle(d.subscription.billingCycle);
        }
      })
      .catch((e: any) => setError(e.message))
      .finally(() => setLoading(false));
  }, [accountId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("payment") === "success") {
      setPaymentSuccess(true);
      window.history.replaceState({}, "", "/dashboard/billing");
      // Refresh data after payment
      if (accountId) {
        getBillingData({ data: { accountId } }).then(setBillingData).catch(() => {});
      }
    }
  }, [accountId]);

  const handleUpgrade = async () => {
    if (!accountId || !billingData?.subscription) return;
    setUpgrading(true);
    setError(null);
    try {
      const sub = billingData.subscription;
      const priceId = getStripePriceId(sub.planSlug, selectedBillingCycle);
      if (!priceId) throw new Error(`No Stripe price for ${sub.planSlug} / ${selectedBillingCycle}`);

      const resp = await fetch("/api/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          price_id: priceId,
          plan: sub.planId,
          account_id: accountId,
        }),
      });
      const result = await resp.json();
      if (result.ok && result.url) {
        window.location.href = result.url;
      } else {
        throw new Error(result.error || "Checkout failed");
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUpgrading(false);
    }
  };

  if (loading) return <div className="animate-pulse p-8 text-center text-slate-400">Loading billing...</div>;

  if (!accountId) {
    return (
      <div className="card text-center py-12">
        <p className="text-slate-500">Please sign in to manage billing.</p>
      </div>
    );
  }

  const sub = billingData?.subscription;
  const invoices = billingData?.invoices || [];
  const isTrialing = sub?.status === "trialing";
  const isActive = sub?.status === "active";
  const daysLeft = sub?.trialEnd
    ? Math.max(0, Math.ceil((new Date(sub.trialEnd).getTime() - Date.now()) / 86400000))
    : 0;
  const weeklyPrice = sub?.weeklyPrice || 2500;
  const monthlyPrice = sub?.monthlyPrice || 5000;
  const currentPrice = selectedBillingCycle === "weekly" ? weeklyPrice : monthlyPrice;
  const stripePriceId = sub ? getStripePriceId(sub.planSlug, selectedBillingCycle) : null;

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Billing & Subscription</h2>
        <p className="mt-1 text-sm text-slate-500">
          Manage your payment methods, billing cycle, and view invoices.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {paymentSuccess && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          ✅ Payment successful! Your subscription is now active.
        </div>
      )}

      {/* Current Plan */}
      <div className="card mb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {isTrialing && <span className="badge-amber">Free Trial</span>}
            {isActive && <span className="badge-green">Active Plan</span>}
            {!sub && <span className="badge-slate">No Subscription</span>}
            <h3 className="mt-2 text-lg font-semibold text-slate-900">
              {sub ? `${sub.planName} Service` : "No Active Plan"}
            </h3>
            {sub && (
              <p className="text-sm text-slate-500">
                <span className="font-medium text-slate-700">${(currentPrice / 100).toFixed(2)}</span> / {selectedBillingCycle}
                {isActive && sub.currentPeriodEnd && (
                  <> — Next billing: {new Date(sub.currentPeriodEnd).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</>
                )}
                {isTrialing && (
                  <> — Trial ends {new Date(sub.trialEnd).toLocaleDateString("en-US", { month: "short", day: "numeric" })} ({daysLeft} days left)</>
                )}
              </p>
            )}
            {sub && stripePriceId && (
              <p className="mt-1 text-xs text-slate-400">Stripe price: {stripePriceId}</p>
            )}
          </div>
          <div className="flex gap-2">
            {isTrialing && (
              <button onClick={handleUpgrade} disabled={upgrading || !stripePriceId} className="btn-primary text-sm px-4 py-2">
                {upgrading ? "Redirecting..." : "Subscribe Now"}
              </button>
            )}
            {isActive && (
              <button onClick={handleUpgrade} disabled={upgrading || !stripePriceId} className="btn-secondary text-sm px-4 py-2">
                {upgrading ? "Redirecting..." : "Change Plan"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Billing Cycle */}
      {sub && (
        <div className="card mb-6">
          <h3 className="font-semibold text-slate-900">Billing Cycle</h3>
          <p className="mt-1 text-sm text-slate-500">Choose how often you'd like to be billed.</p>
          <div className="mt-4 flex gap-3">
            <button
              onClick={() => setSelectedBillingCycle("weekly")}
              className={`flex-1 rounded-xl border-2 p-4 text-center transition-all ${
                selectedBillingCycle === "weekly"
                  ? "border-emerald-600 bg-emerald-50/50"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="text-base font-semibold text-slate-900">Weekly</div>
              <div className="text-sm text-slate-500">${(weeklyPrice / 100).toFixed(2)} / week</div>
            </button>
            <button
              onClick={() => setSelectedBillingCycle("monthly")}
              className={`flex-1 rounded-xl border-2 p-4 text-center transition-all ${
                selectedBillingCycle === "monthly"
                  ? "border-emerald-600 bg-emerald-50/50"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="text-base font-semibold text-slate-900">Monthly</div>
              <div className="text-sm text-slate-500">${(monthlyPrice / 100).toFixed(2)} / month</div>
              {weeklyPrice * 4 > monthlyPrice && (
                <span className="badge-green mt-1 inline-block">
                  Save ${(((weeklyPrice * 4) - monthlyPrice) / 100).toFixed(0)}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {!sub && (
        <div className="card mb-6 text-center py-8">
          <h3 className="text-lg font-semibold text-slate-900">Ready to get started?</h3>
          <p className="mt-2 text-sm text-slate-500">Choose a plan and we'll take care of your trash day.</p>
          <a href="/signup" className="btn-primary inline-block mt-4 text-sm px-6 py-2">View Plans</a>
        </div>
      )}

      {/* Accepted Payment Methods */}
      <div className="card mb-6">
        <h3 className="font-semibold text-slate-900">Accepted Payment Methods</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {["Credit/Debit Card", "Apple Pay", "Google Pay", "Cash App Pay"].map((m) => (
            <div key={m} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-xs font-medium text-slate-600">{m}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Invoice History */}
      <div className="card">
        <h3 className="font-semibold text-slate-900">Invoice History</h3>
        <p className="mt-1 text-sm text-slate-500">View and download past invoices.</p>
        <div className="mt-4 space-y-2">
          {invoices.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No invoices yet.</p>
          ) : (
            invoices.map((inv: any) => (
              <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{inv.id.slice(0, 8)}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(inv.periodStart || inv.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    {inv.periodEnd && <> — {new Date(inv.periodEnd).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</>}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-900">
                    ${(inv.amountCents / 100).toFixed(2)} {inv.currency?.toUpperCase?.() || "USD"}
                  </span>
                  <span className={inv.status === "paid" ? "badge-green" : inv.status === "pending" ? "badge-amber" : "badge-slate"}>
                    {inv.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}