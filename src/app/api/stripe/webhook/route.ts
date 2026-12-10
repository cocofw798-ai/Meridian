import type { NextRequest } from "next/server";
import { verifyStripeSignature, type StripeCheckoutSession, type StripeSubscription } from "@/lib/stripe";
import { paymentsEnabled } from "@/modules/billing/queries";
import { recordSubscriptionById } from "@/modules/billing/stripe-sync";

type StripeEvent = { id: string; type: string; data: { object: unknown } };

/**
 * Stripe tells us here when a subscription starts, changes, renews or ends.
 * Optional: without it the app still checks with Stripe after checkout, on
 * the plan page, and when a paid period runs out. Each event is re-read from
 * Stripe by id, so an old or replayed event can't set a stale state.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !paymentsEnabled()) return Response.json({ error: "not configured" }, { status: 503 });

  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return Response.json({ error: "bad signature" }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(payload) as StripeEvent;
  } catch {
    return Response.json({ error: "bad payload" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as StripeCheckoutSession;
      const sub = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      if (sub) await recordSubscriptionById(sub, session.client_reference_id ?? undefined);
    } else if (event.type.startsWith("customer.subscription.")) {
      await recordSubscriptionById((event.data.object as StripeSubscription).id);
    }
  } catch (e) {
    console.error("[stripe webhook]", event.type, e instanceof Error ? e.message : e);
    // Stripe retries on errors.
    return Response.json({ error: "could not process" }, { status: 500 });
  }
  return Response.json({ received: true });
}
