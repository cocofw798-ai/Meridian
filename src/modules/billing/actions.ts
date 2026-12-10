"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { errorState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { stripe, StripeError, type StripeCheckoutSession } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { getPlanInfo, paymentsEnabled } from "./queries";
import { ensurePrice, portalConfiguration } from "./stripe-sync";

const checkoutInput = z.object({ organizationId: z.uuid(), plan: z.enum(["pro", "team"]) });

const NOT_READY = "Upgrades aren't switched on yet. Please try again soon.";

function stripeTrouble(e: unknown): ActionState {
  console.error("[billing]", e instanceof StripeError ? `${e.status} ${e.code ?? ""} ${e.message}` : e);
  return errorState("We couldn't reach the payment page. Please try again in a minute.");
}

async function ownerOnly(orgId: string) {
  const ctx = await getOrganizationContext(orgId);
  if (ctx.role !== "owner") return null;
  return ctx;
}

async function customerId(orgId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("organization_billing").select("stripe_customer_id").eq("organization_id", orgId).maybeSingle();
  return data?.stripe_customer_id ?? null;
}

/** Opens Stripe Checkout for Pro or Team. Already paying? The portal changes plans. */
export async function startCheckout(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = checkoutInput.safeParse({ organizationId: formData.get("organizationId"), plan: formData.get("plan") });
  if (!parsed.success) return errorState("Choose a plan.");
  const { organizationId, plan } = parsed.data;
  if (!(await ownerOnly(organizationId))) return errorState("Only the owner can change the plan.");
  if (!paymentsEnabled()) return errorState(NOT_READY);

  const info = await getPlanInfo(organizationId);
  if (!info.ready) return errorState(NOT_READY);
  if (!info.launched) return errorState("Paid plans haven't started yet: everything is included free during early access.");
  if (!info.earlyAccess && info.plan !== "free") return openPortalFor(organizationId);

  let url: string | null;
  try {
    const price = await ensurePrice(plan);
    const customer = await customerId(organizationId);
    const session = await stripe<StripeCheckoutSession>("POST", "/checkout/sessions", {
      mode: "subscription",
      line_items: [{ price: price.id, quantity: 1 }],
      client_reference_id: organizationId,
      customer: customer ?? undefined,
      customer_email: customer ? undefined : (user.email ?? undefined),
      subscription_data: { metadata: { organization_id: organizationId, plan } },
      metadata: { organization_id: organizationId, plan },
      allow_promotion_codes: true,
      success_url: `${env.siteUrl}/o/${organizationId}/billing?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.siteUrl}/o/${organizationId}/billing`,
    });
    url = session.url;
  } catch (e) {
    return stripeTrouble(e);
  }
  if (!url) return errorState("We couldn't open the payment page. Please try again.");
  redirect(url);
}

async function openPortalFor(organizationId: string): Promise<ActionState> {
  const customer = await customerId(organizationId);
  if (!customer) return errorState("There's no subscription to manage yet.");
  let url: string;
  try {
    const configuration = await portalConfiguration();
    const session = await stripe<{ url: string }>("POST", "/billing_portal/sessions", {
      customer,
      configuration,
      return_url: `${env.siteUrl}/o/${organizationId}/billing?back=1`,
    });
    url = session.url;
  } catch (e) {
    return stripeTrouble(e);
  }
  redirect(url);
}

/** Stripe's page to change plan, update the card, see invoices or cancel. */
export async function openBillingPortal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const organizationId = z.uuid().safeParse(formData.get("organizationId"));
  if (!organizationId.success) return errorState("Something went wrong. Please try again.");
  if (!(await ownerOnly(organizationId.data))) return errorState("Only the owner can manage billing.");
  if (!paymentsEnabled()) return errorState(NOT_READY);
  return openPortalFor(organizationId.data);
}
