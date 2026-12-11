import type { Metadata } from "next";
import { JobForm } from "@/components/jobs/job-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { createJob } from "@/modules/jobs/actions";
import { listContacts } from "@/modules/contacts/queries";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "New job" };

export default async function NewJobPage({ params, searchParams }: PageProps<"/o/[orgId]/jobs/new">) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { organization } = await getOrganizationContext(orgId);
  const [contacts, members] = await Promise.all([listContacts(orgId), listMembers(orgId)]);
  const contactId = typeof sp.customer === "string" && contacts.some((c) => c.id === sp.customer) ? sp.customer : null;
  return (
    <>
      <PageHeader title="Plan a job" />
      <Card className="max-w-lg">
        <CardBody>
          <JobForm
            action={createJob}
            orgId={orgId}
            timeZone={organization.timezone}
            contacts={contacts.map((c) => ({ id: c.id, name: c.name }))}
            members={members.map((m) => ({ userId: m.userId, name: m.displayName ?? m.email }))}
            job={{ contactId }}
            submitLabel="Plan job"
          />
        </CardBody>
      </Card>
    </>
  );
}
