import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { LeadFields } from "@/components/leads/lead-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createLead } from "@/modules/leads/actions";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function NewLeadPage({ params }: PageProps<"/o/[orgId]/leads/new">) {
  const { orgId } = await params;
  const { role } = await getOrganizationContext(orgId);
  if (!can.writeLeads(role)) notFound();

  return (
    <>
      <Link href={`/o/${orgId}/leads`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Leads</T>
      </Link>
      <PageHeader title="Add lead" description="Someone called, walked in or messaged you directly." />
      <Card className="max-w-xl">
        <CardBody className="py-5">
          <ActionForm action={createLead}>
            <input type="hidden" name="organizationId" value={orgId} />
            <LeadFields />
            <div className="flex gap-2 pt-1">
              <SubmitButton pendingLabel="Saving…"><T>Save lead</T></SubmitButton>
              <ButtonLink href={`/o/${orgId}/leads`} variant="ghost"><T>Cancel</T></ButtonLink>
            </div>
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
