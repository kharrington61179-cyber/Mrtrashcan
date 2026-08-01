import Stripe from "stripe";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  return new Stripe(key, { apiVersion: "2025-06-30.basil" as any });
}

/**
 * Create a Stripe Checkout Session and return the URL.
 * Used by signup flow to collect payment after free trial.
 */
export async function createCheckoutSession(params: {
  accountId: string;
  accountEmail: string;
  planName: string;
  planSlug: string;
  billingCycle: "weekly" | "monthly";
  amountCents: number;
  successUrl: string;
  cancelUrl: string;
  subscriptionId: string;
  invoiceId: string;
}): Promise<{ url: string }> {
  const stripe = getStripe();

  // Create or get stripe customer
  let customerId: string;
  const existing = await stripe.customers.list({ email: params.accountEmail, limit: 1 });
  if (existing.data.length > 0) {
    customerId = existing.data[0].id;
  } else {
    const customer = await stripe.customers.create({
      email: params.accountEmail,
      metadata: { account_id: params.accountId },
    });
    customerId = customer.id;
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: `Mr. Trashcan — ${params.planName}`,
            description: `${params.billingCycle === "weekly" ? "Weekly" : "Monthly"} billing`,
          },
          recurring: {
            interval: params.billingCycle === "weekly" ? "week" : "month",
            interval_count: 1,
          },
          unit_amount: params.amountCents,
        },
        quantity: 1,
      },
    ],
    metadata: {
      account_id: params.accountId,
      subscription_id: params.subscriptionId,
      invoice_id: params.invoiceId,
      plan_slug: params.planSlug,
      billing_cycle: params.billingCycle,
    },
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    allow_promotion_codes: true,
    billing_address_collection: "auto",
  });

  return { url: session.url! };
}

/**
 * Create a Checkout Session for upgrading from free trial.
 */
export async function createUpgradeSession(params: {
  accountId: string;
  accountEmail: string;
  subscriptionId: string;
  planName: string;
  billingCycle: "weekly" | "monthly";
  amountCents: number;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string }> {
  return createCheckoutSession({
    ...params,
    planSlug: "",
    invoiceId: "",
  });
}

/**
 * Verify a Stripe webhook signature.
 */
export function verifyWebhook(
  payload: string,
  signature: string,
): Stripe.Event {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET not set");
  return stripe.webhooks.constructEvent(payload, signature, secret);
}

/**
 * Get Stripe publishable key (safe for client).
 */
export function getPublishableKey(): string {
  return process.env.STRIPE_PUBLISHABLE_KEY || "";
}
