import type { Metadata } from "next";
import { InsightsView } from "@/components/insights/insights-view";
import { getPlanInfo } from "@/modules/billing/queries";
import { getInsights } from "@/modules/insights/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage({ params }: PageProps<"/o/[orgId]/insights">) {
  const { orgId } = await params;
  const { organization } = await getOrganizationContext(orgId);
  const [plan, insights] = await Promise.all([getPlanInfo(orgId), getInsights(orgId)]);
  return <InsightsView orgId={orgId} currency={organization.currencyCode} insights={insights} plan={plan.plan} />;
}
