import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { InvoiceFields } from "@/components/invoices/invoice-fields";
import { shortDate } from "@/components/invoices/invoice-row";
import { LineItemsCard } from "@/components/documents/line-items-card";
import { ViewedStatus } from "@/components/documents/viewed-status";
import { SharePanel } from "@/components/documents/share-panel";
import { ChaseDetails } from "@/components/documents/chase-panel";
import { SendToCustomer } from "@/components/documents/send-to-customer";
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
  setInvoiceDeposit,
  setInvoiceStatus,
  settleInvoice,
  updateInvoice,
  updateInvoiceItem,
} from "@/modules/invoices/actions";
import { getInvoice, getInvoiceSchedule } from "@/modules/invoices/queries";
import { RepeatCard } from "@/components/invoices/repeat-card";
import { getPlanInfo } from "@/modules/billing/queries";
import { amountDueNow, badgeStatus, balanceMinor as owedOn, depositMinor, INVOICE_STATUS_META, invoiceNumber, todayIn } from "@/modules/invoices/status";
import { CreditNotesCard } from "@/components/invoices/credit-notes-card";
import { DepositForm } from "@/components/payments/deposit-form";
import { PaymentsCard } from "@/components/payments/payments-card";
import { PhotosCard } from "@/components/photos/photos-card";
import { listDocumentPhotos } from "@/modules/photos/queries";
import { getOrganizationContext, getPaymentSettings } from "@/modules/organizations/queries";
import { sendingStatus } from "@/modules/sending/providers";
import { listSentMessages } from "@/modules/sending/queries";

export default async function InvoicePage({ params }: PageProps<"/o/[orgId]/invoices/[invoiceId]">) {
  const { orgId, invoiceId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const [invoice, payment, repeat, plan, photos] = await Promise.all([
    getInvoice(orgId, invoiceId),
    getPaymentSettings(orgId),
    getInvoiceSchedule(orgId, invoiceId),
    getPlanInfo(orgId),
    listDocumentPhotos(orgId, { invoiceId }),
  ]);
  const canWrite = can.writeInvoices(role);
  const editable = canWrite && invoice.status === "draft";
  const channels = sendingStatus();
  const [contact, catalog, sent] = await Promise.all([
    invoice.contactId ? getContact(orgId, invoice.contactId) : null,
    editable ? listCatalog(orgId) : [],
    (channels.email || channels.sms) && invoice.status !== "draft" ? listSentMessages(orgId, invoice.id) : [],
  ]);
  const tz = organization.timezone;
  const cur = invoice.currencyCode;
  const status = badgeStatus(invoice, tz);
  const meta = INVOICE_STATUS_META[status];
  const open = invoice.status === "sent";
  // A credit note corrects another invoice: issued, never paid.
  const credit = invoice.creditFor !== null;
  const original = invoice.creditedInvoice;
  const originalLabel = original ? invoiceNumber(original.number) : "the invoice";
  const settled = invoice.paidMinor + invoice.creditedMinor;
  const balanceMinor = owedOn(invoice);
  const dueNow = amountDueNow(invoice);
  const deposit = depositMinor(invoice.totalMinor, invoice.depositPercent);
  const askMinor = open ? dueNow.amountMinor : invoice.totalMinor;
  const askText = dueNow.isDeposit
    ? `a deposit of ${formatMoney(askMinor, cur)} (${invoice.depositPercent}% of ${formatMoney(invoice.totalMinor, cur)})`
    : settled > 0
      ? `the remaining ${formatMoney(askMinor, cur)}`
      : formatMoney(askMinor, cur);
  const publicUrl = `${env.siteUrl}/i/${invoice.publicKey}`;
  const label = invoiceNumber(invoice.number);
  const common = { action: setInvoiceStatus, orgId, parentField: "invoiceId" as const, parentId: invoice.id };

  return (
    <>
      <Link href={`/o/${orgId}/invoices`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Invoices</T>
      </Link>

      <header className="mb-5">
        <p className="font-mono text-xs text-ink-faint">{credit ? `Credit note · ${label}` : label}</p>
        <h1 className="mt-0.5 text-[26px] leading-tight break-words sm:text-3xl">{invoice.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
          <span>for {invoice.customerName}</span>
          {original ? (
            <Link href={`/o/${orgId}/invoices/${original.id}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="receipt" className="h-4 w-4" /> Corrects {originalLabel}
            </Link>
          ) : null}
          {invoice.quoteId ? (
            <Link href={`/o/${orgId}/quotes/${invoice.quoteId}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="quote" className="h-4 w-4" /> <T>Quote</T>
            </Link>
          ) : null}
          {contact ? (
            <Link href={`/o/${orgId}/customers/${contact.id}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="customers" className="h-4 w-4" /> <T>Customer</T>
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
                {status === "void"
                  ? "Void"
                  : credit
                    ? "Credit"
                    : status === "credited"
                      ? "Credited"
                      : status === "paid"
                        ? "Paid"
                        : open && settled > 0
                          ? "Still to pay"
                          : "Amount due"}
              </p>
              <p className={`mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl ${status === "void" ? "text-chrome-soft line-through" : ""}`}>
                {credit ? "−" : null}
                <CountUp value={open ? balanceMinor : invoice.totalMinor} currency={cur} />
              </p>
              <p className="mt-2 text-sm text-chrome-soft">
                {open && invoice.paidMinor > 0 ? `${formatMoney(invoice.paidMinor, cur)} of ${formatMoney(invoice.totalMinor, cur)} paid · ` : ""}
                {!credit && invoice.creditedMinor > 0 ? `${formatMoney(invoice.creditedMinor, cur)} credited · ` : ""}
                {credit
                  ? `Takes ${formatMoney(invoice.totalMinor, cur)} off ${originalLabel}`
                  : invoice.dueDate && invoice.status === "sent"
                  ? `${status === "overdue" ? "Was due" : "Due"} ${shortDate(invoice.dueDate)}`
                  : invoice.status === "paid" && invoice.paidAt
                    ? `Paid ${dateTime(invoice.paidAt, tz)}`
                    : `${formatMoney(invoice.subtotalMinor, cur)} + ${formatMoney(invoice.taxMinor, cur)} tax`}
              </p>
              {deposit > 0 && !credit && invoice.status !== "void" ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {dueNow.isDeposit
                    ? `Deposit due first: ${formatMoney(dueNow.amountMinor, cur)}`
                    : invoice.status === "draft"
                      ? `${invoice.depositPercent}% deposit: ${formatMoney(deposit, cur)} upfront`
                      : `${invoice.depositPercent}% deposit received`}
                </p>
              ) : null}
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
            lockedHint={invoice.status === "draft" ? undefined : credit ? "Issued credit notes are locked." : "Sent invoices are locked."}
            actions={{ add: addInvoiceItem, update: updateInvoiceItem, remove: deleteInvoiceItem }}
            catalog={catalog}
            priceListHref={`/o/${orgId}/settings#price-list`}
          />

          {photos.ready ? (
            <PhotosCard orgId={orgId} parentField="invoiceId" parentId={invoice.id} photos={photos.photos} editable={canWrite} kind="invoice" />
          ) : null}

          {invoice.notes && !editable ? (
            <Card>
              <CardHeader title="Note to the customer" />
              <CardBody><p className="leading-relaxed whitespace-pre-wrap break-words">{invoice.notes}</p></CardBody>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          {!payment.details && !credit && can.editSettings(role) && invoice.status !== "paid" && invoice.status !== "void" ? (
            <Link href={`/o/${orgId}/settings#payments`} className="lift flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <Icon name="sparkles" className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong className="block"><T>Add your payment details</T></strong><T>Tell customers how to pay you (bank account, IBAN). They appear on every invoice.</T></span>
            </Link>
          ) : null}

          {credit && invoice.status === "draft" && canWrite ? (
            <Card className="animate-enter" style={stagger(1)}>
              <CardBody className="py-5">
                <p className="flex items-center gap-2 font-semibold"><Icon name="send" className="h-5 w-5 text-brand-600" /> <T>Ready to issue?</T></p>
                <p className="mt-1 text-sm text-ink-soft">
                  {invoice.items.length === 0
                    ? "Add a line for what you're taking off, like a discount or the part of the job that didn't happen."
                    : `It gets a number in your invoice series and takes ${formatMoney(invoice.totalMinor, cur)} off ${originalLabel}. Remove or change lines to credit only part of it.`}
                </p>
                {invoice.items.length > 0 ? (
                  <div className="mt-4">
                    <StatusButton {...common} status="issued" variant="primary" className="w-full">
                      Issue credit note <Icon name="arrowRight" className="h-4 w-4" />
                    </StatusButton>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          {credit && invoice.status === "issued" ? (
            <section className="animate-enter-scale relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-glow">
              <div aria-hidden className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-violet-400/20 blur-3xl" />
              <div className="relative">
                <p className="flex items-center gap-2 font-semibold">
                  <Icon name="check" className="h-5 w-5 text-brand-400" strokeWidth={2.25} /> <T>Credit note issued</T>
                </p>
                <p className="mt-1 mb-4 text-sm text-chrome-soft">
                  {original?.status === "paid"
                    ? `${originalLabel} was already paid: refund ${formatMoney(invoice.totalMinor, cur)}, or take it off their next invoice.`
                    : `${originalLabel} now asks ${formatMoney(invoice.totalMinor, cur)} less. Send this to the customer so their records match.`}
                </p>
                <SharePanel
                  url={publicUrl}
                  subject={`Credit note ${label}`}
                  message={`Hi ${invoice.customerName.split(" ")[0]}, here is credit note ${label} from ${organization.name}: ${formatMoney(invoice.totalMinor, cur)} off invoice ${originalLabel}. You can view it here: ${publicUrl}`}
                  email={invoice.customerEmail}
                  phone={contact?.phone ?? null}
                />
                <SendToCustomer
                  orgId={orgId}
                  kind="invoice"
                  id={invoice.id}
                  email={invoice.customerEmail}
                  phone={contact?.phone || null}
                  channels={channels}
                  sent={sent}
                  timeZone={tz}
                  canSend={canWrite}
                />
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-brand-400 hover:underline">
                  See what the customer sees <Icon name="arrowRight" className="h-4 w-4" />
                </a>
              </div>
            </section>
          ) : null}

          {credit && invoice.status === "issued" && canWrite ? (
            <Card>
              <CardHeader title="Other actions" />
              <CardBody className="space-y-2">
                <StatusButton {...common} status="draft" variant="ghost" className="w-full">
                  <Icon name="pencil" className="h-4 w-4" /> <T>Back to draft to edit</T>
                </StatusButton>
                <Confirm label="Void this credit note…">
                  <p className="mb-2 text-sm text-ink-soft">Voiding cancels the credit: {originalLabel} asks the full amount again. It keeps its number for your records.</p>
                  <StatusButton {...common} status="void" variant="danger" className="w-full">Yes, void {label}</StatusButton>
                </Confirm>
              </CardBody>
            </Card>
          ) : null}

          {!credit && invoice.status === "draft" && canWrite ? (
            <Card className="animate-enter" style={stagger(1)}>
              <CardBody className="py-5">
                <p className="flex items-center gap-2 font-semibold"><Icon name="send" className="h-5 w-5 text-brand-600" /> <T>Ready to send?</T></p>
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
                <p className="mt-1 mb-4 text-sm text-chrome-soft"><T>Share the link. It shows the amount, due date and how to pay.</T></p>
                <ViewedStatus views={invoice.views} timeZone={tz} />
                <SharePanel
                  url={publicUrl}
                  subject={`Invoice ${label}: ${invoice.title}`}
                  message={
                    status === "overdue"
                      ? `Hi ${invoice.customerName.split(" ")[0]}, a friendly reminder that invoice ${label} from ${organization.name} is now due: ${askText}. You can view it and the payment details here: ${publicUrl}`
                      : `Hi ${invoice.customerName.split(" ")[0]}, here is invoice ${label} from ${organization.name}, for ${askText}. You can view it and the payment details here: ${publicUrl}`
                  }
                  email={invoice.customerEmail}
                  phone={contact?.phone ?? null}
                />
                {status === "overdue" && canWrite ? (
                  <ChaseDetails
                    open
                    c={{
                      orgId,
                      kind: "invoice",
                      id: invoice.id,
                      label,
                      title: invoice.title,
                      overdueSince: invoice.dueDate,
                      url: publicUrl,
                      business: organization.name,
                      customerName: invoice.customerName,
                      email: invoice.customerEmail,
                      phone: contact?.phone ?? null,
                      timeZone: tz,
                    }}
                  />
                ) : null}
                <SendToCustomer
                  orgId={orgId}
                  kind="invoice"
                  id={invoice.id}
                  email={invoice.customerEmail}
                  phone={contact?.phone || null}
                  channels={channels}
                  sent={sent}
                  timeZone={tz}
                  canSend={canWrite}
                />
                {canWrite ? (
                  <ActionForm action={settleInvoice} hideSuccess className="mt-4 space-y-2">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="invoiceId" value={invoice.id} />
                    <SubmitButton variant="accent" className="w-full" pendingLabel="One moment…">
                      <Icon name="check" className="h-4 w-4" strokeWidth={2.25} />
                      {settled > 0 ? `Rest paid (${formatMoney(balanceMinor, cur)})` : "Paid in full"}
                    </SubmitButton>
                  </ActionForm>
                ) : null}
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
              <p className="relative mt-3 text-lg font-semibold">{status === "credited" ? "Credited in full" : "Paid"}</p>
              <p className="relative text-sm text-chrome-soft">{invoice.paidAt ? dateTime(invoice.paidAt, tz) : ""} · {formatMoney(invoice.totalMinor, cur)}</p>
            </section>
          ) : null}

          {invoice.paymentsReady && (open || invoice.payments.length > 0) ? (
            <PaymentsCard
              orgId={orgId}
              invoiceId={invoice.id}
              currency={cur}
              totalMinor={invoice.totalMinor - invoice.creditedMinor}
              paidMinor={invoice.paidMinor}
              payments={invoice.payments}
              canRecord={canWrite && open}
              canRemove={canWrite && (invoice.status === "sent" || invoice.status === "paid")}
              suggestedMinor={dueNow.amountMinor}
              suggestedIsDeposit={dueNow.isDeposit}
              today={todayIn(tz)}
            />
          ) : null}

          {!credit && invoice.creditsReady && (invoice.status === "sent" || invoice.status === "paid" || invoice.creditNotes.length > 0) ? (
            <CreditNotesCard
              orgId={orgId}
              invoiceId={invoice.id}
              currency={cur}
              notes={invoice.creditNotes}
              canCreate={canWrite && (invoice.status === "sent" || invoice.status === "paid") && invoice.creditedMinor < invoice.totalMinor}
            />
          ) : null}

          {editable && !credit && invoice.paymentsReady ? (
            <Card>
              <CardHeader title="Deposit" description="Ask for part of the money before you start." />
              <CardBody>
                <DepositForm
                  action={setInvoiceDeposit}
                  orgId={orgId}
                  parentField="invoiceId"
                  parentId={invoice.id}
                  depositPercent={invoice.depositPercent}
                  totalMinor={invoice.totalMinor}
                  currency={cur}
                />
              </CardBody>
            </Card>
          ) : null}

          {canWrite && !credit && repeat.available && invoice.status !== "void" ? (
            <RepeatCard orgId={orgId} invoiceId={invoice.id} plan={plan.plan} schedule={repeat.schedule} timeZone={tz} />
          ) : null}

          {canWrite && !credit && (invoice.status === "sent" || invoice.status === "paid") ? (
            <Card>
              <CardHeader title="Other actions" />
              <CardBody className="space-y-2">
                {settled > 0 ? (
                  <p className="text-sm text-ink-soft">
                    {invoice.status === "paid" && settled >= invoice.totalMinor
                      ? invoice.paidMinor > 0
                        ? "Paid through the payments above. Remove one to mark it unpaid again."
                        : "Settled by its credit notes. Void one to reopen it."
                      : invoice.paidMinor > 0
                        ? "This invoice has payments. Remove them first to edit or void it."
                        : "This invoice has credit notes. Void them first to edit or void it."}
                  </p>
                ) : null}
                {invoice.status === "paid" && settled < invoice.totalMinor ? (
                  <StatusButton {...common} status="sent" className="w-full"><T>Mark as unpaid</T></StatusButton>
                ) : invoice.status === "sent" && settled === 0 ? (
                  <StatusButton {...common} status="draft" variant="ghost" className="w-full">
                    <Icon name="pencil" className="h-4 w-4" /> <T>Back to draft to edit</T>
                  </StatusButton>
                ) : null}
                {settled === 0 ? (
                  <Confirm label="Void this invoice…">
                    <p className="mb-2 text-sm text-ink-soft"><T>Voiding cancels the invoice for good. It keeps its number for your records.</T></p>
                    <StatusButton {...common} status="void" variant="danger" className="w-full">Yes, void {label}</StatusButton>
                  </Confirm>
                ) : null}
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
                  <InvoiceFields termsDays={payment.termsDays} defaults={invoice} creditNote={credit} />
                  <SubmitButton variant="secondary" className="w-full"><T>Save details</T></SubmitButton>
                </ActionForm>
              ) : (
                <dl className="space-y-3 text-sm">
                  <div><dt className="text-ink-soft"><T>Customer</T></dt><dd>{invoice.customerName}</dd></div>
                  <div><dt className="text-ink-soft"><T>Email</T></dt><dd className="break-all">{invoice.customerEmail ?? "—"}</dd></div>
                  {invoice.customerAddress ? <div><dt className="text-ink-soft"><T>Address</T></dt><dd className="whitespace-pre-line break-words">{invoice.customerAddress}</dd></div> : null}
                  <div><dt className="text-ink-soft"><T>Issued</T></dt><dd>{invoice.issueDate ? shortDate(invoice.issueDate) : "—"}</dd></div>
                  {credit ? null : <div><dt className="text-ink-soft"><T>Due</T></dt><dd>{invoice.dueDate ? shortDate(invoice.dueDate) : "—"}</dd></div>}
                  {deposit > 0 ? <div><dt className="text-ink-soft"><T>Deposit</T></dt><dd>{invoice.depositPercent}% ({formatMoney(deposit, cur)})</dd></div> : null}
                </dl>
              )}
            </CardBody>
          </Card>

          {canWrite && !credit ? (
            <ActionForm action={duplicateInvoice} hideSuccess className="space-y-1">
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="invoiceId" value={invoice.id} />
              <SubmitButton variant="secondary" className="w-full" pendingLabel="Copying…">
                <Icon name="plus" className="h-4 w-4" /> <T>Copy as new invoice</T>
              </SubmitButton>
              <InlineFormMessage />
            </ActionForm>
          ) : null}

          {canWrite && invoice.status === "draft" && invoice.number === null ? (
            <Confirm label="Delete draft…">
              <ActionForm action={deleteInvoice}>
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <SubmitButton variant="danger" className="w-full" pendingLabel="Deleting…"><T>Yes, delete this draft</T></SubmitButton>
              </ActionForm>
            </Confirm>
          ) : null}
        </div>
      </div>
    </>
  );
}
