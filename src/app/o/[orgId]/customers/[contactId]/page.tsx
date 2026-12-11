import { T } from "@/components/i18n/lang-provider";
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
import { SharePanel } from "@/components/documents/share-panel";
import { Badge } from "@/components/ui/badge";
import { InlineFormMessage } from "@/components/ui/action-form";
import { env } from "@/lib/env";
import { listJobs } from "@/modules/jobs/queries";
import { JOB_STATUS_META } from "@/modules/jobs/status";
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

  return (
    <>
      <Link href={`/o/${orgId}/customers`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Customers</T>
      </Link>
      <div className="mb-5 flex items-center gap-4">
        <Avatar name={contact.name} size="lg" />
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight break-words sm:text-3xl">{contact.name}</h1>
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
        </div>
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
      )}
      </div>
      <div className="order-1 space-y-4 lg:order-2">
        <LinkedQuotes orgId={orgId} quotes={quotes} newHref={`/o/${orgId}/quotes/new?contact=${contact.id}`} canWrite={can.writeQuotes(role)} />
        <LinkedInvoices orgId={orgId} invoices={invoices} newHref={`/o/${orgId}/invoices/new?contact=${contact.id}`} canWrite={can.writeInvoices(role)} timeZone={organization.timezone} />
        {jobs.ready ? (
          <Card>
            <CardHeader
              title="Jobs"
              action={can.writeQuotes(role) ? <Link href={`/o/${orgId}/jobs/new?customer=${contact.id}`} className="text-sm font-medium text-brand-700"><T>New job</T></Link> : undefined}
            />
            {jobs.jobs.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {jobs.jobs.map((j) => (
                  <li key={j.id}>
                    <Link href={`/o/${orgId}/jobs/${j.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-muted/60">
                      <span className="min-w-0 truncate font-medium">{j.title}</span>
                      <Badge tone={JOB_STATUS_META[j.status].tone}>{JOB_STATUS_META[j.status].label}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <CardBody className="pt-0 text-sm text-ink-soft"><T>No jobs yet.</T></CardBody>
            )}
          </Card>
        ) : null}
        {portalUrl ? (
          <Card>
            <CardHeader title="Customer page" description="One private link with every quote and invoice you sent them. Drafts stay hidden." />
            <CardBody className="space-y-3 pt-0">
              <SharePanel
                url={portalUrl}
                subject={`Your quotes and invoices from ${organization.name}`}
                message={`Hi ${contact.name.split(" ")[0]}, here are all your quotes and invoices from ${organization.name}: ${portalUrl}`}
                email={contact.email}
                phone={contact.phone}
              />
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
        ) : null}
      </div>
      </div>
    </>
  );
}
