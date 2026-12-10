import type { Metadata } from "next";
import { InviteView } from "@/components/referrals/invite-view";
import { getPlanInfo } from "@/modules/billing/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { getReferrals } from "@/modules/referrals/queries";

export const metadata: Metadata = { title: "Invite a business" };

export default async function InvitePage({ params }: PageProps<"/o/[orgId]/invite">) {
  const { orgId } = await params;
  const { organization } = await getOrganizationContext(orgId);
  const [plan, referrals] = await Promise.all([getPlanInfo(orgId), getReferrals(orgId)]);
  return (
    <InviteView
      orgName={organization.name}
      timeZone={organization.timezone}
      referrals={referrals}
      earning={plan.ready && (plan.earlyAccess || !plan.launched)}
    />
  );
}
