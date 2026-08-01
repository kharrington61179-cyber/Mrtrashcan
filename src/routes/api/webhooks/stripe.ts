import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook } from "~/lib/stripe";
import { sql } from "~/db";

export const Route = createFileRoute("/api/webhooks/stripe")({
  component: () => null,
});

/**
 * Stripe Webhook Handler
 * POST /api/webhooks/stripe
 *
 * Handles:
 * - checkout.session.completed → mark invoice paid, update subscription status
 * - checkout.session.async_payment_succeeded → mark invoice paid
 * - checkout.session.expired → mark invoice failed
 * - invoice.payment_succeeded → update invoice status
 * - customer.subscription.deleted → mark subscription cancelled
 *
 * This is a server-only API route. In TanStack Start, we use a server function
 * approach via the API route pattern with a raw request handler.
 *
 * We export a loader that handles the POST request.
 */

// TanStack Start API routes: export an async function matching the HTTP method
export async function POST({ request }: { request: Request }) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature") || "";

  try {
    const event = verifyWebhook(body, signature);
    const db = sql();

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as any;
        const { account_id, subscription_id, invoice_id } = session.metadata || {};

        if (account_id) {
          // Update account with stripe customer ID
          if (session.customer) {
            await db`
              UPDATE accounts SET stripe_customer_id = ${session.customer as string}
              WHERE id = ${account_id}::uuid
            `;
          }
        }

        if (subscription_id && session.subscription) {
          // Update subscription: mark as active + store stripe subscription ID
          await db`
            UPDATE subscriptions
            SET status = 'active',
                stripe_subscription_id = ${session.subscription as string}
            WHERE id = ${subscription_id}::uuid
          `;
        }

        if (invoice_id && invoice_id !== "") {
          // Mark invoice as paid
          await db`
            UPDATE invoices
            SET status = 'paid',
                stripe_invoice_id = ${session.invoice as string || null},
                paid_at = now()
            WHERE id = ${invoice_id}::uuid
          `;
        }
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object as any;
        const { invoice_id } = session.metadata || {};
        if (invoice_id && invoice_id !== "") {
          await db`UPDATE invoices SET status = 'failed' WHERE id = ${invoice_id}::uuid`;
        }
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as any;
        if (invoice.subscription) {
          // Find our invoice by stripe_invoice_id or subscription
          await db`
            UPDATE invoices
            SET status = 'paid', stripe_invoice_id = ${invoice.id},
                paid_at = now()
            WHERE stripe_invoice_id = ${invoice.id}
              OR (subscription_id IN (
                SELECT id FROM subscriptions WHERE stripe_subscription_id = ${invoice.subscription as string}
              ) AND status = 'pending')
          `;
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as any;
        await db`
          UPDATE invoices
          SET status = 'failed'
          WHERE stripe_invoice_id = ${invoice.id}
        `;
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as any;
        await db`
          UPDATE subscriptions
          SET status = 'cancelled', cancelled_at = now()
          WHERE stripe_subscription_id = ${subscription.id}
        `;
        break;
      }

      default:
        // Unhandled event type — acknowledge receipt
        break;
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("Stripe webhook error:", err.message);
    return new Response(JSON.stringify({ error: `Webhook error: ${err.message}` }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
}
