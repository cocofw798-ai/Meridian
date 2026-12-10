import type { Metadata } from "next";
import { BillingView } from "@/components/billing/billing-view";
import { getPlanInfo, paymentsEnabled } from "@/modules/billing/queries";
import { recordCheckoutSession, refreshSubscription } from "@/modules/billing/stripe-sync";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Plan" };

export default async function BillingPage({ params, searchParams }: PageProps<"/o/[orgId]/billing">) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { role, organization } = await getOrganizationContext(orgId);
  const payments = paymentsEnabled();

  // Back from Stripe: check with Stripe directly rather than wait for the webhook.
  let notice: "paid" | "pending" | null = null;
  const sessionId = typeof sp.session_id === "string" ? sp.session_id : null;
  if (payments && sessionId) {
    try {
      notice = (await recordCheckoutSession(sessionId, orgId)) ? "paid" : "pending";
    } catch (e) {
      console.error("[billing] checkout check failed", e instanceof Error ? e.message : e);
      notice = "pending";
    }
  } else if (payments && sp.back) {
    await refreshSubscription(orgId).catch((e) => console.error("[billing] refresh failed", e instanceof Error ? e.message : e));
  }

  const info = await getPlanInfo(orgId);
  if (notice === "paid" && info.plan === "free") notice = "pending";

  return (
    <BillingView
      orgId={orgId}
      timeZone={organization.timezone}
      info={info}
      isOwner={role === "owner"}
      payments={payments}
      notice={notice}
    />
  );
}
