import Link from "next/link";
import { ContactFields } from "@/components/org/contact-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { deleteContact, updateContact } from "@/modules/contacts/actions";
import { getContact } from "@/modules/contacts/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function CustomerPage({ params }: PageProps<"/o/[orgId]/customers/[contactId]">) {
  const { orgId, contactId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const contact = await getContact(orgId, contactId);
  const canWrite = can.writeContacts(role);
  const fmt = (d: string) =>
    new Date(d).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: organization.timezone });

  return (
    <>
      <Link href={`/o/${orgId}/customers`} className="mb-3 inline-flex min-h-11 items-center text-sm text-ink-soft hover:text-ink">
        ← Customers
      </Link>
      <PageHeader title={contact.name} description={`Added ${fmt(contact.createdAt)}`} />

      {canWrite ? (
        <div className="max-w-lg space-y-4">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <ActionForm action={updateContact}>
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="contactId" value={contact.id} />
                <ContactFields defaults={contact} />
                <SubmitButton>Save changes</SubmitButton>
              </ActionForm>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Delete customer" description="This permanently removes the customer for everyone in your organization." />
            <CardBody>
              <Confirm label="Delete customer…">
                <ActionForm action={deleteContact}>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="contactId" value={contact.id} />
                  <SubmitButton variant="danger" pendingLabel="Deleting…">Yes, delete permanently</SubmitButton>
                </ActionForm>
              </Confirm>
            </CardBody>
          </Card>
        </div>
      ) : (
        <Card className="max-w-lg">
          <CardBody>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
              <dt className="text-ink-soft">Email</dt>
              <dd className="break-all">{contact.email ? <a className="text-brand-700 hover:underline" href={`mailto:${contact.email}`}>{contact.email}</a> : "—"}</dd>
              <dt className="text-ink-soft">Phone</dt>
              <dd>{contact.phone ? <a className="text-brand-700 hover:underline" href={`tel:${contact.phone}`}>{contact.phone}</a> : "—"}</dd>
              <dt className="text-ink-soft">Last updated</dt>
              <dd>{fmt(contact.updatedAt)}</dd>
            </dl>
          </CardBody>
        </Card>
      )}
    </>
  );
}
