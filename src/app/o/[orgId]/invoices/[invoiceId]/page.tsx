import Link from "next/link";
import { Icon } from "@/components/icons";
import { InvoiceFields } from "@/components/invoices/invoice-fields";
import { shortDate } from "@/components/invoices/invoice-row";
import { LineItemsCard } from "@/components/documents/line-items-card";
import { ViewedStatus } from "@/components/documents/viewed-status";
import { SharePanel } from "@/components/documents/share-panel";
import { StatusButton } from "@/components/documents/status-button";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { CountUp } from "@/components/ui/count-up";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import { listCatalog } from "@/modules/catalog/queries";
import { getContact } from "@/modules/contacts/queries";
import {
  addInvoiceItem,
  deleteInvoice,
  deleteInvoiceItem,
  duplicateInvoice,
  setInvoiceStatus,
  updateInvoice,
  updateInvoiceItem,
} from "@/modules/invoices/actions";
import { getInvoice, getInvoiceSchedule } from "@/modules/invoices/queries";
import { RepeatCard } from "@/components/invoices/repeat-card";
import { getPlanInfo } from "@/modules/billing/queries";
import { displayStatus, INVOICE_STATUS_META, invoiceNumber } from "@/modules/invoices/status";
import { getOrganizationContext, getPaymentSettings } from "@/modules/organizations/queries";

export default async function InvoicePage({ params }: PageProps<"/o/[orgId]/invoices/[invoiceId]">) {
  const { orgId, invoiceId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const [invoice, payment, repeat, plan] = await Promise.all([
    getInvoice(orgId, invoiceId),
    getPaymentSettings(orgId),
    getInvoiceSchedule(orgId, invoiceId),
    getPlanInfo(orgId),
  ]);
  const canWrite = can.writeInvoices(role);
  const editable = canWrite && invoice.status === "draft";
  const [contact, catalog] = await Promise.all([
    invoice.contactId ? getContact(orgId, invoice.contactId) : null,
    editable ? listCatalog(orgId) : [],
  ]);
  const tz = organization.timezone;
  const cur = invoice.currencyCode;
  const status = displayStatus(invoice.status, invoice.dueDate, tz);
  const meta = INVOICE_STATUS_META[status];
  const publicUrl = `${env.siteUrl}/i/${invoice.publicKey}`;
  const label = invoiceNumber(invoice.number);
  const common = { action: setInvoiceStatus, orgId, parentField: "invoiceId" as const, parentId: invoice.id };

  return (
    <>
      <Link href={`/o/${orgId}/invoices`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> Invoices
      </Link>

      <header className="mb-5">
        <p className="font-mono text-xs text-ink-faint">{label}</p>
        <h1 className="mt-0.5 text-[26px] leading-tight break-words sm:text-3xl">{invoice.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
          <span>for {invoice.customerName}</span>
          {invoice.quoteId ? (
            <Link href={`/o/${orgId}/quotes/${invoice.quoteId}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="quote" className="h-4 w-4" /> Quote
            </Link>
          ) : null}
          {contact ? (
            <Link href={`/o/${orgId}/customers/${contact.id}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="customers" className="h-4 w-4" /> Customer
            </Link>
          ) : null}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <section className="animate-enter relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-glow" style={stagger(0)}>
            <div aria-hidden className="bg-grid absolute inset-0 opacity-60" />
            <div aria-hidden className={`animate-drift absolute -top-20 -right-16 h-56 w-56 rounded-full blur-3xl ${status === "overdue" ? "bg-red-500/25" : "bg-brand-500/25"}`} />
            <div className="relative">
              <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase">
                {status === "paid" ? "Paid" : status === "void" ? "Void" : "Amount due"}
              </p>
              <p className={`mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl ${status === "void" ? "text-chrome-soft line-through" : ""}`}>
                <CountUp value={invoice.totalMinor} currency={cur} />
              </p>
              <p className="mt-2 text-sm text-chrome-soft">
                {invoice.dueDate && invoice.status === "sent"
                  ? `${status === "overdue" ? "Was due" : "Due"} ${shortDate(invoice.dueDate)}`
                  : invoice.status === "paid" && invoice.paidAt
                    ? `Paid ${dateTime(invoice.paidAt, tz)}`
                    : `${formatMoney(invoice.subtotalMinor, cur)} + ${formatMoney(invoice.taxMinor, cur)} tax`}
              </p>
            </div>
          </section>

          <LineItemsCard
            orgId={orgId}
            parentField="invoiceId"
            parentId={invoice.id}
            currency={cur}
            items={invoice.items}
            totals={invoice}
            editable={editable}
            lockedHint={invoice.status === "draft" ? undefined : "Sent invoices are locked."}
            actions={{ add: addInvoiceItem, update: updateInvoiceItem, remove: deleteInvoiceItem }}
            catalog={catalog}
            priceListHref={`/o/${orgId}/settings#price-list`}
          />

          {invoice.notes && !editable ? (
            <Card>
              <CardHeader title="Note to the customer" />
              <CardBody><p className="leading-relaxed whitespace-pre-wrap break-words">{invoice.notes}</p></CardBody>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          {!payment.details && can.editSettings(role) && invoice.status !== "paid" && invoice.status !== "void" ? (
            <Link href={`/o/${orgId}/settings#payments`} className="lift flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <Icon name="sparkles" className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong className="block">Add your payment details</strong>Tell customers how to pay you (bank account, IBAN). They appear on every invoice.</span>
            </Link>
          ) : null}

          {invoice.status === "draft" && canWrite ? (
            <Card className="animate-enter" style={stagger(1)}>
              <CardBody className="py-5">
                <p className="flex items-center gap-2 font-semibold"><Icon name="send" className="h-5 w-5 text-brand-600" /> Ready to send?</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {invoice.items.length === 0
                    ? "Add at least one line first."
                    : invoice.number
                      ? `It keeps its number, ${label}.`
                      : "It gets its invoice number when you send it, and can't be deleted after that (only voided)."}
                </p>
                {invoice.items.length > 0 ? (
                  <div className="mt-4">
                    <StatusButton {...common} status="sent" variant="primary" className="w-full">
                      Send invoice <Icon name="arrowRight" className="h-4 w-4" />
                    </StatusButton>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          {invoice.status === "sent" ? (
            <section className="animate-enter-scale relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-glow">
              <div aria-hidden className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-amber-400/20 blur-3xl" />
              <div className="relative">
                <p className="flex items-center gap-2 font-semibold">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className={`animate-ping-soft absolute inline-flex h-full w-full rounded-full ${status === "overdue" ? "bg-red-400" : "bg-amber-400"}`} />
                    <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${status === "overdue" ? "bg-red-400" : "bg-amber-400"}`} />
                  </span>
                  {status === "overdue" ? "Overdue: send a reminder" : "Waiting for payment"}
                </p>
                <p className="mt-1 mb-4 text-sm text-chrome-soft">Share the link. It shows the amount, due date and how to pay.</p>
                <ViewedStatus views={invoice.views} timeZone={tz} />
                <SharePanel
                  url={publicUrl}
                  subject={`Invoice ${label}: ${invoice.title}`}
                  message={
                    status === "overdue"
                      ? `Hi ${invoice.customerName.split(" ")[0]}, a friendly reminder that invoice ${label} from ${organization.name} (${formatMoney(invoice.totalMinor, cur)}) is now due. You can view it and the payment details here: ${publicUrl}`
                      : `Hi ${invoice.customerName.split(" ")[0]}, here is invoice ${label} from ${organization.name} for ${formatMoney(invoice.totalMinor, cur)}. You can view it and the payment details here: ${publicUrl}`
                  }
                  email={invoice.customerEmail}
                  phone={contact?.phone ?? null}
                />
                <div className="mt-4">
                  <StatusButton {...common} status="paid" variant="accent" className="w-full">
                    <Icon name="check" className="h-4 w-4" strokeWidth={2.25} /> Mark as paid
                  </StatusButton>
                </div>
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-brand-400 hover:underline">
                  See what the customer sees <Icon name="arrowRight" className="h-4 w-4" />
                </a>
              </div>
            </section>
          ) : null}

          {invoice.status === "paid" ? (
            <section className="animate-enter-scale relative overflow-hidden rounded-2xl hero-panel bg-chrome p-5 text-white shadow-glow">
              <span className="animate-pop relative grid h-12 w-12 place-items-center rounded-full bg-brand-500 text-white shadow-lg">
                <Icon name="check" className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <p className="relative mt-3 text-lg font-semibold">Paid</p>
              <p className="relative text-sm text-chrome-soft">{invoice.paidAt ? dateTime(invoice.paidAt, tz) : ""} · {formatMoney(invoice.totalMinor, cur)}</p>
            </section>
          ) : null}

          {canWrite && repeat.available && invoice.status !== "void" ? (
            <RepeatCard orgId={orgId} invoiceId={invoice.id} plan={plan.plan} schedule={repeat.schedule} timeZone={tz} />
          ) : null}

          {canWrite && (invoice.status === "sent" || invoice.status === "paid") ? (
            <Card>
              <CardHeader title="Other actions" />
              <CardBody className="space-y-2">
                {invoice.status === "paid" ? (
                  <StatusButton {...common} status="sent" className="w-full">Mark as unpaid</StatusButton>
                ) : (
                  <StatusButton {...common} status="draft" variant="ghost" className="w-full">
                    <Icon name="pencil" className="h-4 w-4" /> Back to draft to edit
                  </StatusButton>
                )}
                <Confirm label="Void this invoice…">
                  <p className="mb-2 text-sm text-ink-soft">Voiding cancels the invoice for good. It keeps its number for your records.</p>
                  <StatusButton {...common} status="void" variant="danger" className="w-full">Yes, void {label}</StatusButton>
                </Confirm>
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Details" />
            <CardBody>
              {editable ? (
                <ActionForm action={updateInvoice}>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="invoiceId" value={invoice.id} />
                  <InvoiceFields termsDays={payment.termsDays} defaults={invoice} />
                  <SubmitButton variant="secondary" className="w-full">Save details</SubmitButton>
                </ActionForm>
              ) : (
                <dl className="space-y-3 text-sm">
                  <div><dt className="text-ink-soft">Customer</dt><dd>{invoice.customerName}</dd></div>
                  <div><dt className="text-ink-soft">Email</dt><dd className="break-all">{invoice.customerEmail ?? "—"}</dd></div>
                  {invoice.customerAddress ? <div><dt className="text-ink-soft">Address</dt><dd className="whitespace-pre-line break-words">{invoice.customerAddress}</dd></div> : null}
                  <div><dt className="text-ink-soft">Issued</dt><dd>{invoice.issueDate ? shortDate(invoice.issueDate) : "—"}</dd></div>
                  <div><dt className="text-ink-soft">Due</dt><dd>{invoice.dueDate ? shortDate(invoice.dueDate) : "—"}</dd></div>
                </dl>
              )}
            </CardBody>
          </Card>

          {canWrite ? (
            <ActionForm action={duplicateInvoice} hideSuccess className="space-y-1">
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="invoiceId" value={invoice.id} />
              <SubmitButton variant="secondary" className="w-full" pendingLabel="Copying…">
                <Icon name="plus" className="h-4 w-4" /> Copy as new invoice
              </SubmitButton>
              <InlineFormMessage />
            </ActionForm>
          ) : null}

          {canWrite && invoice.status === "draft" && invoice.number === null ? (
            <Confirm label="Delete draft…">
              <ActionForm action={deleteInvoice}>
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <SubmitButton variant="danger" className="w-full" pendingLabel="Deleting…">Yes, delete this draft</SubmitButton>
              </ActionForm>
            </Confirm>
          ) : null}
        </div>
      </div>
    </>
  );
}
