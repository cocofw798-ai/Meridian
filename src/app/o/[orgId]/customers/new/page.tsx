import { T } from "@/components/i18n/lang-provider";
import { notFound } from "next/navigation";
import { ContactFields } from "@/components/org/contact-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createContact } from "@/modules/contacts/actions";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function NewCustomerPage({ params }: PageProps<"/o/[orgId]/customers/new">) {
  const { orgId } = await params;
  const { role } = await getOrganizationContext(orgId);
  if (!can.writeContacts(role)) notFound();

  return (
    <>
      <PageHeader title="Add customer" description="Someone you work with or have worked with." />
      <Card className="max-w-lg">
        <CardBody>
          <ActionForm action={createContact}>
            <input type="hidden" name="organizationId" value={orgId} />
            <ContactFields />
            <div className="flex gap-2">
              <SubmitButton pendingLabel="Saving…"><T>Save customer</T></SubmitButton>
              <ButtonLink href={`/o/${orgId}/customers`} variant="ghost"><T>Cancel</T></ButtonLink>
            </div>
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
