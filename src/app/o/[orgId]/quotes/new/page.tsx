import { T } from "@/components/i18n/lang-provider";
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
import { listQuoteTemplates, templateTotalMinor } from "@/modules/quotes/templates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/cn";

function inDays(days: number, timeZone: string): string {
  // YYYY-MM-DD in the organization's timezone.
  return new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA", { timeZone });
}

export default async function NewQuotePage({ params, searchParams }: PageProps<"/o/[orgId]/quotes/new">) {
  const { orgId } = await params;
  const { lead: leadParam, contact: contactParam, template: templateParam } = await searchParams;
  const { role, organization } = await getOrganizationContext(orgId);
  if (!can.writeQuotes(role)) notFound();

  const leadId = z.uuid().safeParse(leadParam).data;
  const contactId = z.uuid().safeParse(contactParam).data;
  const [lead, defaults, { templates }] = await Promise.all([
    leadId ? getLead(orgId, leadId) : null,
    getDocumentDefaults(orgId, false),
    listQuoteTemplates(orgId),
  ]);
  const template = templates.find((t) => t.id === templateParam) ?? null;
  const withTemplate = (id: string | null) => {
    const q = new URLSearchParams();
    if (leadParam && typeof leadParam === "string") q.set("lead", leadParam);
    if (contactParam && typeof contactParam === "string") q.set("contact", contactParam);
    if (id) q.set("template", id);
    const qs = q.toString();
    return `/o/${orgId}/quotes/new${qs ? `?${qs}` : ""}`;
  };
  const contact = contactId ? await getContact(orgId, contactId) : lead?.contactId ? await getContact(orgId, lead.contactId) : null;
  const backHref = lead ? `/o/${orgId}/leads/${lead.id}` : contact ? `/o/${orgId}/customers/${contact.id}` : `/o/${orgId}/quotes`;

  return (
    <>
      <Link href={backHref} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Back</T>
      </Link>
      <PageHeader title="New quote" description="Start with the basics. You'll add the lines and prices next." />
      <PlanUsageNotice orgId={orgId} kind="quote" />
      {templates.length ? (
        <section className="mb-4 max-w-xl">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold"><T>Start from a template</T></h2>
            <Link href={`/o/${orgId}/quotes/templates`} className="text-sm text-ink-soft hover:text-ink"><T>Manage</T></Link>
          </div>
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
            {templates.map((t) => {
              const active = t.id === template?.id;
              return (
                <li key={t.id} className="shrink-0">
                  <Link
                    href={withTemplate(active ? null : t.id)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex min-h-12 flex-col justify-center rounded-xl px-3.5 py-2 text-left text-sm transition",
                      active ? "bg-chrome text-white" : "bg-surface shadow-soft-sm ring-1 ring-line hover:ring-ink/20",
                    )}
                  >
                    <span className="font-medium">{t.name}</span>
                    <span className={cn("text-xs tabular-nums", active ? "text-chrome-soft" : "text-ink-soft")}>
                      {t.items.length} {t.items.length === 1 ? "line" : "lines"} · {formatMoney(templateTotalMinor(t), organization.currencyCode)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <Card className="max-w-xl">
        <CardBody>
          <ActionForm action={createQuote}>
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="leadId" value={lead?.id ?? ""} />
            <input type="hidden" name="contactId" value={contact?.id ?? ""} />
            <input type="hidden" name="templateId" value={template?.id ?? ""} />
            {template ? (
              <p className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2.5 text-sm text-violet-900">
                <Icon name="repeat" className="h-4 w-4" />
                <span className="flex-1">
                  From “{template.name}”: its lines{template.packageNames ? ", options" : ""}
                  {template.depositPercent ? " and deposit" : ""} come along.
                </span>
                <Link href={withTemplate(null)} className="font-medium underline underline-offset-2"><T>Start blank</T></Link>
              </p>
            ) : null}
            {lead || contact ? (
              <p className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-800">
                <Icon name="link" className="h-4 w-4" />
                Linked to {lead ? `lead ${lead.name}` : `customer ${contact?.name}`}
              </p>
            ) : null}
            <QuoteFields
              key={template?.id ?? "blank"}
              defaults={{
                title: template?.title,
                customerName: contact?.name ?? lead?.name,
                customerEmail: contact?.email ?? lead?.email,
                validUntil: inDays(defaults.quoteValidDays ?? 30, organization.timezone),
                notes: template ? template.notes : defaults.quoteNotes,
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
