import "server-only";
import { cache } from "react";
import type { PaidPlanId, PlanId } from "@/lib/plans";
import { stripeConfigured } from "@/lib/stripe";
import { adminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { refreshSubscription } from "./stripe-sync";

export type PlanInfo = {
  /** False until the plans migration has run: everything stays open then. */
  ready: boolean;
  plan: PlanId;
  status: string | null;
  subscribedPlan: PaidPlanId | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasCustomer: boolean;
  /** Whether paid plans have started. Before that, nobody can subscribe. */
  launched: boolean;
  /** Everything in Team, free: before paid plans start, and for 30 days after for businesses that already existed. */
  earlyAccess: boolean;
  /** When early access ends; null while paid plans haven't started. */
  earlyAccessUntil: string | null;
  /** Null: no limit. */
  memberLimit: number | null;
  documentLimit: number | null;
  seatsUsed: number;
  quotesThisMonth: number;
  invoicesThisMonth: number;
};

const NOT_INSTALLED = new Set(["PGRST205", "PGRST202", "42P01", "42883"]);

const OPEN: PlanInfo = {
  ready: false,
  plan: "free",
  status: null,
  subscribedPlan: null,
  periodEnd: null,
  cancelAtPeriodEnd: false,
  hasCustomer: false,
  launched: false,
  earlyAccess: false,
  earlyAccessUntil: null,
  memberLimit: null,
  documentLimit: null,
  seatsUsed: 0,
  quotesThisMonth: 0,
  invoicesThisMonth: 0,
};

/** Whether upgrading can work: Stripe and the server's database key are set. */
export function paymentsEnabled(): boolean {
  return stripeConfigured() && adminConfigured();
}

type Raw = {
  plan: PlanId;
  status: string | null;
  subscribed_plan: PaidPlanId | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  has_customer: boolean;
  /** Missing before the early-access migration has run. */
  launched?: boolean;
  early_access?: boolean;
  early_access_until: string | null;
  member_limit: number | null;
  document_limit: number | null;
  seats_used: number;
  quotes_this_month: number;
  invoices_this_month: number;
};

async function load(orgId: string): Promise<PlanInfo | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_organization_plan", { p_organization_id: orgId });
  if (error) {
    if (NOT_INSTALLED.has(error.code ?? "")) return OPEN;
    throw new Error("Could not load plan");
  }
  if (!data) return null;
  const r = data as unknown as Raw;
  return {
    ready: true,
    plan: r.plan,
    status: r.status,
    subscribedPlan: r.subscribed_plan,
    periodEnd: r.current_period_end,
    cancelAtPeriodEnd: r.cancel_at_period_end,
    hasCustomer: r.has_customer,
    launched: r.launched ?? true,
    earlyAccess: r.early_access ?? false,
    earlyAccessUntil: r.early_access_until,
    memberLimit: r.member_limit,
    documentLimit: r.document_limit,
    seatsUsed: r.seats_used,
    quotesThisMonth: r.quotes_this_month,
    invoicesThisMonth: r.invoices_this_month,
  };
}

/**
 * The business's plan and this month's usage. If a paid period has ended
 * and Stripe hasn't told us about the renewal yet, ask Stripe first.
 */
export const getPlanInfo = cache(async (orgId: string): Promise<PlanInfo> => {
  await getOrganizationContext(orgId);
  let info = await load(orgId);
  if (!info) return OPEN;
  const stale =
    info.subscribedPlan !== null &&
    info.status !== "canceled" &&
    info.periodEnd !== null &&
    new Date(info.periodEnd).getTime() < Date.now() &&
    paymentsEnabled();
  if (stale) {
    try {
      await refreshSubscription(orgId);
      info = (await load(orgId)) ?? info;
    } catch (e) {
      console.error("[billing] refresh failed", e instanceof Error ? e.message : e);
    }
  }
  return info;
});
