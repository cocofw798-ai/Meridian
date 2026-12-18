import { T } from "@/components/i18n/lang-provider";
import { CustomerProfileView } from "@/components/customers/customer-profile-view";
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
import { SharePanel } from "@/components/documents/share-panel";
import { InlineFormMessage } from "@/components/ui/action-form";
import { env } from "@/lib/env";
import { listJobs } from "@/modules/jobs/queries";
import { buildCustomerProfile } from "@/modules/contacts/profile";
import { invoiceNumber, todayIn } from "@/modules/invoices/status";
import { nowMs } from "@/modules/jobs/list";
import { resetPortalLink } from "@/modules/portal/actions";
import { getPortalKey } from "@/modules/portal/queries";

export default async function CustomerPage({ params }: PageProps<"/o/[orgId]/customers/[contactId]">) {
  const { orgId, contactId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const [contact, quotes, invoices, jobs, portalKey] = await Promise.all([
    getContact(orgId, contactId),
    listQuotes(orgId, { contactId }),
    listInvoices(orgId, { contactId }),
    listJobs(orgId, { contactId, limit: 20 }),
    getPortalKey(orgId, contactId),
  ]);
  const portalUrl = portalKey ? `${env.siteUrl}/c/${portalKey}` : null;
  const canWrite = can.writeContacts(role);
  const fmt = (d: string) =>
    new Date(d).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: organization.timezone });
  const tz = organization.timezone;
  const profile = buildCustomerProfile(invoices, quotes, jobs.jobs, todayIn(tz), nowMs());
  const chase = profile.chase;
  const canChase = chase && portalUrl && (chase.kind === "quote" ? can.writeQuotes(role) : can.writeInvoices(role));

  const details = canWrite ? (
    <>
      <Card>
        <CardHeader title="Details" />
        <CardBody>
          <ActionForm action={updateContact}>
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="contactId" value={contact.id} />
            <ContactFields defaults={contact} />
            <SubmitButton><T>Save changes</T></SubmitButton>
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
              <SubmitButton variant="danger" pendingLabel="Deleting…"><T>Yes, delete permanently</T></SubmitButton>
            </ActionForm>
          </Confirm>
        </CardBody>
      </Card>
    </>
  ) : (
    <Card>
      <CardBody>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
          <dt className="text-ink-soft"><T>Email</T></dt>
          <dd className="break-all">{contact.email ? <a className="text-brand-700 hover:underline" href={`mailto:${contact.email}`}>{contact.email}</a> : "—"}</dd>
          <dt className="text-ink-soft"><T>Phone</T></dt>
          <dd>{contact.phone ? <a className="text-brand-700 hover:underline" href={`tel:${contact.phone}`}>{contact.phone}</a> : "—"}</dd>
          <dt className="text-ink-soft"><T>Last updated</T></dt>
          <dd>{fmt(contact.updatedAt)}</dd>
        </dl>
      </CardBody>
    </Card>
  );

  const portal = portalUrl ? (
    <Card>
      <CardHeader title="Customer page" description="One private link with every quote and invoice you sent them. Drafts stay hidden." />
      <CardBody className="space-y-3 pt-0">
        <div className="rounded-2xl bg-chrome p-3">
          <SharePanel
            url={portalUrl}
            subject={`Your quotes and invoices from ${organization.name}`}
            message={`Hi ${contact.name.split(" ")[0]}, here are all your quotes and invoices from ${organization.name}: ${portalUrl}`}
            email={contact.email}
            phone={contact.phone}
          />
        </div>
        {can.writeQuotes(role) ? (
          <Confirm label="Make a new link">
            <ActionForm action={resetPortalLink} hideSuccess={false} className="space-y-2">
              <input type="hidden" name="contactId" value={contact.id} />
              <p className="text-sm text-ink-soft"><T>The old link stops working. Use this if it was sent to the wrong person.</T></p>
              <SubmitButton variant="danger" size="sm" pendingLabel="Making…"><T>Make a new link</T></SubmitButton>
              <InlineFormMessage />
            </ActionForm>
          </Confirm>
        ) : null}
      </CardBody>
    </Card>
  ) : null;

  return (
    <CustomerProfileView
      d={{
        orgId,
        base: `/o/${orgId}`,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        since: contact.createdAt,
        currency: organization.currencyCode,
        timeZone: tz,
        profile,
        chase:
          canChase && chase && portalUrl
            ? {
                orgId,
                kind: chase.kind,
                id: chase.id,
                label: chase.kind === "invoice" ? invoiceNumber(chase.number) : "",
                title: chase.title,
                overdueSince: chase.kind === "invoice" ? chase.overdueSince : null,
                url: portalUrl,
                business: organization.name,
                customerName: contact.name,
                email: contact.email,
                phone: contact.phone,
                timeZone: tz,
              }
            : null,
        newQuoteHref: can.writeQuotes(role) ? `/o/${orgId}/quotes/new?contact=${contact.id}` : null,
        newInvoiceHref: can.writeInvoices(role) ? `/o/${orgId}/invoices/new?contact=${contact.id}` : null,
        newJobHref: jobs.ready && can.writeQuotes(role) ? `/o/${orgId}/jobs/new?customer=${contact.id}` : null,
      }}
      side={portal}
    >
      {details}
    </CustomerProfileView>
  );
}
