import "server-only";
import { z } from "zod";
import { env } from "@/lib/env";
import { getPlan, type PaidPlanId } from "@/lib/plans";
import { stripe, type StripeCheckoutSession, type StripePrice, type StripeSubscription } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

const LIVE = new Set(["active", "trialing", "past_due"]);

/** Stripe price for a plan, created the first time it's needed. */
function lookupKey(plan: PaidPlanId): string {
  return `meridian_${plan}_eur_${getPlan(plan).priceCents}_month`;
}

export async function ensurePrice(plan: PaidPlanId): Promise<StripePrice> {
  const key = lookupKey(plan);
  const found = await stripe<{ data: StripePrice[] }>("GET", "/prices", { lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0];
  const p = getPlan(plan);
  return stripe<StripePrice>(
    "POST",
    "/prices",
    {
      currency: "eur",
      unit_amount: p.priceCents,
      recurring: { interval: "month" },
      lookup_key: key,
      product_data: { name: `Meridian ${p.name}` },
      metadata: { plan },
    },
    `price-${key}`,
  );
}

function planOf(sub: StripeSubscription): PaidPlanId | null {
  const match = /^meridian_(pro|team)_/.exec(sub.items.data[0]?.price.lookup_key ?? "");
  if (match) return match[1] as PaidPlanId;
  const meta = sub.metadata?.plan;
  return meta === "pro" || meta === "team" ? meta : null;
}

/**
 * Writes what Stripe says about a subscription into organization_billing.
 * `orgId` is the business the caller expects; a subscription that names a
 * different one is ignored.
 */
export async function recordSubscription(sub: StripeSubscription, orgId?: string): Promise<boolean> {
  const metaOrg = sub.metadata?.organization_id;
  const organizationId = metaOrg ?? orgId;
  if (!organizationId || !z.uuid().safeParse(organizationId).success) return false;
  if (orgId && metaOrg && orgId !== metaOrg) return false;
  const plan = planOf(sub);
  if (!plan) return false;

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("organization_billing")
    .select("stripe_subscription_id, status")
    .eq("organization_id", organizationId)
    .maybeSingle();
  // An old subscription ending must not cancel a newer one.
  if (existing?.stripe_subscription_id && existing.stripe_subscription_id !== sub.id && LIVE.has(existing.status) && !LIVE.has(sub.status)) {
    return false;
  }

  const periodEnd = sub.current_period_end ?? sub.items.data[0]?.current_period_end;
  const { error } = await admin.from("organization_billing").upsert(
    {
      organization_id: organizationId,
      plan,
      status: sub.status,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end || sub.cancel_at !== null,
      stripe_customer_id: sub.customer,
      stripe_subscription_id: sub.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );
  if (error) throw new Error(`Could not record subscription: ${error.message}`);
  return true;
}

export async function recordSubscriptionById(subscriptionId: string, orgId?: string): Promise<boolean> {
  if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId)) return false;
  const sub = await stripe<StripeSubscription>("GET", `/subscriptions/${subscriptionId}`);
  return recordSubscription(sub, orgId);
}

/** After checkout: confirm with Stripe that this business paid. */
export async function recordCheckoutSession(sessionId: string, orgId: string): Promise<boolean> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  const session = await stripe<StripeCheckoutSession>("GET", `/checkout/sessions/${sessionId}`, { expand: ["subscription"] });
  if (session.client_reference_id !== orgId || !session.subscription) return false;
  if (typeof session.subscription === "string") return recordSubscriptionById(session.subscription, orgId);
  return recordSubscription(session.subscription, orgId);
}

/** Asks Stripe for the business's subscription again (a renewal, a cancellation...). */
export async function refreshSubscription(orgId: string): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin.from("organization_billing").select("stripe_subscription_id").eq("organization_id", orgId).maybeSingle();
  if (data?.stripe_subscription_id) await recordSubscriptionById(data.stripe_subscription_id, orgId);
}

/** Customer portal settings: change plan, update card, cancel, invoices. */
export async function portalConfiguration(): Promise<string> {
  const [pro, team] = await Promise.all([ensurePrice("pro"), ensurePrice("team")]);
  const version = `v1:${pro.id}:${team.id}`;
  const list = await stripe<{ data: Array<{ id: string; metadata: Record<string, string> | null }> }>("GET", "/billing_portal/configurations", {
    active: true,
    limit: 100,
  });
  const found = list.data.find((c) => c.metadata?.meridian === version);
  if (found) return found.id;
  const created = await stripe<{ id: string }>(
    "POST",
    "/billing_portal/configurations",
    {
      business_profile: {
        headline: "Manage your Meridian plan",
        privacy_policy_url: `${env.siteUrl}/privacy`,
        terms_of_service_url: `${env.siteUrl}/terms`,
      },
      features: {
        customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
        subscription_update: {
          enabled: true,
          default_allowed_updates: ["price"],
          proration_behavior: "create_prorations",
          products: [
            { product: pro.product, prices: [pro.id] },
            { product: team.product, prices: [team.id] },
          ],
        },
      },
      metadata: { meridian: version },
    },
    `portal-${version}`,
  );
  return created.id;
}
