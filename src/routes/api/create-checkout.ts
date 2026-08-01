import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import Stripe from "stripe";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  return new Stripe(key, { apiVersion: "2025-06-30.basil" as any });
}

const createCheckoutSession = createServerFn({ method: "POST" })
  .validator((d: {
    accountId: string;
    accountEmail: string;
    planName: string;
    planSlug: string;
    billingCycle: "weekly" | "monthly";
    amountCents: number;
    subscriptionId: string;
  }) => d)
  .handler(async ({ data }) => {
    const stripe = getStripe();
    const db = sql();

    // Create a pending invoice
    const periodStart = new Date().toISOString().slice(0, 10);
    const periodEnd = new Date(Date.now() + (data.billingCycle === "weekly" ? 7 : 30) * 86400000).toISOString().slice(0, 10);
    const dueDate = new Date().toISOString().slice(0, 10);

    const invResult = await db`
      INSERT INTO invoices (subscription_id, account_id, amount_cents, currency, status, due_date, period_start, period_end)
      VALUES (${data.subscriptionId}::uuid, ${data.accountId}::uuid, ${data.amountCents}, 'usd', 'pending', ${dueDate}::date, ${periodStart}::date, ${periodEnd}::date)
      RETURNING id
    `;
    const invoiceId = invResult[0].id;

    // Get or create Stripe customer
    let customerId: string;
    const existing = await stripe.customers.list({ email: data.accountEmail, limit: 1 });
    if (existing.data.length > 0) {
      customerId = existing.data[0].id;
    } else {
      const customer = await stripe.customers.create({
        email: data.accountEmail,
        metadata: { account_id: data.accountId },
      });
      customerId = customer.id;
    }

    // Update account with stripe customer id
    await db`
      UPDATE accounts SET stripe_customer_id = ${customerId} WHERE id = ${data.accountId}::uuid
    `;

    const origin = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{
        price_data: {
          currency: "usd",
          product_data: {
            name: `Mr. Trashcan — ${data.planName}`,
            description: `${data.billingCycle === "weekly" ? "Weekly" : "Monthly"} billing`,
          },
          recurring: {
            interval: data.billingCycle === "weekly" ? "week" : "month",
            interval_count: 1,
          },
          unit_amount: data.amountCents,
        },
        quantity: 1,
      }],
      metadata: {
        account_id: data.accountId,
        subscription_id: data.subscriptionId,
        invoice_id: invoiceId,
        plan_slug: data.planSlug,
        billing_cycle: data.billingCycle,
      },
      success_url: `${origin}/dashboard?payment=success`,
      cancel_url: `${origin}/signup?payment=cancelled`,
      allow_promotion_codes: true,
      billing_address_collection: "auto",
    });

    return { url: session.url };
  });

export const Route = createFileRoute("/api/create-checkout")({
  component: () => null,
});

export async function POST({ request }: { request: Request }) {
  try {
    const body = await request.json();
    const result = await createCheckoutSession({ data: body });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
