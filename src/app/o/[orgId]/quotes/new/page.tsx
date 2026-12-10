import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Icon } from "@/components/icons";
import { QuoteFields } from "@/components/quotes/quote-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PlanUsageNotice } from "@/components/billing/plan-usage-notice";
import { can } from "@/lib/permissions";
import { getContact } from "@/modules/contacts/queries";
import { getLead } from "@/modules/leads/queries";
import { getDocumentDefaults, getOrganizationContext } from "@/modules/organizations/queries";
import { createQuote } from "@/modules/quotes/actions";

function inDays(days: number, timeZone: string): string {
  // YYYY-MM-DD in the organization's timezone.
  return new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA", { timeZone });
}

export default async function NewQuotePage({ params, searchParams }: PageProps<"/o/[orgId]/quotes/new">) {
  const { orgId } = await params;
  const { lead: leadParam, contact: contactParam } = await searchParams;
  const { role, organization } = await getOrganizationContext(orgId);
  if (!can.writeQuotes(role)) notFound();

  const leadId = z.uuid().safeParse(leadParam).data;
  const contactId = z.uuid().safeParse(contactParam).data;
  const [lead, defaults] = await Promise.all([leadId ? getLead(orgId, leadId) : null, getDocumentDefaults(orgId, false)]);
  const contact = contactId ? await getContact(orgId, contactId) : lead?.contactId ? await getContact(orgId, lead.contactId) : null;
  const backHref = lead ? `/o/${orgId}/leads/${lead.id}` : contact ? `/o/${orgId}/customers/${contact.id}` : `/o/${orgId}/quotes`;

  return (
    <>
      <Link href={backHref} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> Back
      </Link>
      <PageHeader title="New quote" description="Start with the basics. You'll add the lines and prices next." />
      <PlanUsageNotice orgId={orgId} kind="quote" />
      <Card className="max-w-xl">
        <CardBody>
          <ActionForm action={createQuote}>
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="leadId" value={lead?.id ?? ""} />
            <input type="hidden" name="contactId" value={contact?.id ?? ""} />
            {lead || contact ? (
              <p className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-800">
                <Icon name="link" className="h-4 w-4" />
                Linked to {lead ? `lead ${lead.name}` : `customer ${contact?.name}`}
              </p>
            ) : null}
            <QuoteFields
              defaults={{
                customerName: contact?.name ?? lead?.name,
                customerEmail: contact?.email ?? lead?.email,
                validUntil: inDays(defaults.quoteValidDays ?? 30, organization.timezone),
                notes: defaults.quoteNotes,
              }}
            />
            <SubmitButton className="w-full sm:w-auto" pendingLabel="Creating…">
              Continue to prices <Icon name="arrowRight" className="h-4 w-4" />
            </SubmitButton>
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
