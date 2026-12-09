import Link from "next/link";
import { Icon } from "@/components/icons";
import { LinkedInvoices } from "@/components/invoices/linked-invoices";
import { LinkedQuotes } from "@/components/quotes/linked-quotes";
import { Avatar } from "@/components/ui/avatar";
import { ContactFields } from "@/components/org/contact-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { can } from "@/lib/permissions";
import { deleteContact, updateContact } from "@/modules/contacts/actions";
import { getContact } from "@/modules/contacts/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { listQuotes } from "@/modules/quotes/queries";
import { listInvoices } from "@/modules/invoices/queries";

export default async function CustomerPage({ params }: PageProps<"/o/[orgId]/customers/[contactId]">) {
  const { orgId, contactId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const [contact, quotes, invoices] = await Promise.all([
    getContact(orgId, contactId),
    listQuotes(orgId, { contactId }),
    listInvoices(orgId, { contactId }),
  ]);
  const canWrite = can.writeContacts(role);
  const fmt = (d: string) =>
    new Date(d).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: organization.timezone });

  return (
    <>
      <Link href={`/o/${orgId}/customers`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> Customers
      </Link>
      <div className="mb-5 flex items-center gap-4">
        <Avatar name={contact.name} size="lg" />
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight break-words sm:text-3xl">{contact.name}</h1>
          <p className="mt-0.5 text-sm text-ink-soft">Customer since {fmt(contact.createdAt)}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="order-2 lg:order-1">
      {canWrite ? (
        <div className="space-y-4">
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
        <Card>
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
      </div>
      <div className="order-1 space-y-4 lg:order-2">
        <LinkedQuotes orgId={orgId} quotes={quotes} newHref={`/o/${orgId}/quotes/new?contact=${contact.id}`} canWrite={can.writeQuotes(role)} />
        <LinkedInvoices orgId={orgId} invoices={invoices} newHref={`/o/${orgId}/invoices/new?contact=${contact.id}`} canWrite={can.writeInvoices(role)} timeZone={organization.timezone} />
      </div>
      </div>
    </>
  );
}
