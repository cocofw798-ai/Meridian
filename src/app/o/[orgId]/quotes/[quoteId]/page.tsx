import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LineItemsCard } from "@/components/documents/line-items-card";
import { ViewedStatus } from "@/components/documents/viewed-status";
import { MessageThread } from "@/components/quotes/conversation";
import { ReplyForm } from "@/components/quotes/conversation-forms";
import { QuoteFields } from "@/components/quotes/quote-fields";
import { SharePanel } from "@/components/documents/share-panel";
import { ChaseDetails } from "@/components/documents/chase-panel";
import { nowMs } from "@/modules/jobs/list";

function waitedDays(iso: string): number {
  return (nowMs() - Date.parse(iso)) / 86_400_000;
}
import { SendToCustomer } from "@/components/documents/send-to-customer";
import { ActionForm, InlineFormMessage, SubmitButton, TextField } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { CountUp } from "@/components/ui/count-up";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import type { QuoteStatus } from "@/lib/types";
import { listCatalog } from "@/modules/catalog/queries";
import { getContact } from "@/modules/contacts/queries";
import { invoiceQuote } from "@/modules/invoices/actions";
import { listInvoices } from "@/modules/invoices/queries";
import { invoiceNumber } from "@/modules/invoices/status";
import { getLead } from "@/modules/leads/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { addQuoteItem, deleteQuote, duplicateQuote, saveQuoteTemplate, deleteQuoteItem, setQuoteDeposit, setQuoteStatus, updateQuote, updateQuoteItem } from "@/modules/quotes/actions";
import { DepositForm } from "@/components/payments/deposit-form";
import { depositMinor } from "@/modules/invoices/status";
import { OptionsCard } from "@/components/quotes/options-card";
import { PhotosCard } from "@/components/photos/photos-card";
import { listDocumentPhotos } from "@/modules/photos/queries";
import { planJobFromQuote } from "@/modules/jobs/actions";
import { jobForQuote } from "@/modules/jobs/queries";
import { totalsFor } from "@/modules/quotes/options";
import { getQuote } from "@/modules/quotes/queries";
import { sendingStatus } from "@/modules/sending/providers";
import { listSentMessages } from "@/modules/sending/queries";
import { QUOTE_STATUS_META, quoteNumber } from "@/modules/quotes/status";

function StatusButton({
  orgId,
  quoteId,
  status,
  variant = "secondary",
  className,
  children,
}: {
  orgId: string;
  quoteId: string;
  status: QuoteStatus;
  variant?: "primary" | "secondary" | "accent" | "onDark" | "ghost";
  className?: string;
  children: ReactNode;
}) {
  return (
    <ActionForm action={setQuoteStatus} hideSuccess className="space-y-2">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="quoteId" value={quoteId} />
      <input type="hidden" name="status" value={status} />
      <InlineFormMessage />
      <SubmitButton variant={variant} className={className} pendingLabel="One moment…">
        {children}
      </SubmitButton>
    </ActionForm>
  );
}

export default async function QuotePage({ params }: PageProps<"/o/[orgId]/quotes/[quoteId]">) {
  const { orgId, quoteId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const quote = await getQuote(orgId, quoteId);
  const canWrite = can.writeQuotes(role);
  const editable = canWrite && quote.status === "draft";
  const channels = sendingStatus();
  const [lead, contact, invoices, catalog, photos, jobId, sent] = await Promise.all([
    quote.leadId ? getLead(orgId, quote.leadId) : null,
    quote.contactId ? getContact(orgId, quote.contactId) : null,
    listInvoices(orgId, { quoteId: quote.id }),
    editable ? listCatalog(orgId) : [],
    listDocumentPhotos(orgId, { quoteId: quote.id }),
    quote.status === "accepted" ? jobForQuote(orgId, quote.id) : null,
    channels.email || channels.sms ? listSentMessages(orgId, quote.id) : [],
  ]);
  const canDelete = quote.status === "draft" ? canWrite : can.deleteAnyQuote(role);
  const meta = QUOTE_STATUS_META[quote.status];
  const tz = organization.timezone;
  const cur = quote.currencyCode;
  const publicUrl = `${env.siteUrl}/q/${quote.publicKey}`;
  const awaitingReply = quote.messages.at(-1)?.author === "customer";
  const opts = quote.options;
  const optionTotals = opts.names ? opts.names.map((_, i) => totalsFor(quote.items, opts.names, i + 1).totalMinor) : [];
  const extrasMinor = quote.items.filter((i) => i.optional).reduce((sum, i) => sum + i.subtotalMinor + i.taxMinor, 0);

  return (
    <>
      <Link href={`/o/${orgId}/quotes`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Quotes</T>
      </Link>

      <header className="mb-5">
        <p className="font-mono text-xs text-ink-faint">{quoteNumber(quote.number)}</p>
        <h1 className="mt-0.5 text-[26px] leading-tight break-words sm:text-3xl">{quote.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
          <span>for {quote.customerName}</span>
          {lead ? (
            <Link href={`/o/${orgId}/leads/${lead.id}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="leads" className="h-4 w-4" /> <T>Lead</T>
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
          {/* Total */}
          <section className="animate-enter relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-glow" style={stagger(0)}>
            <div aria-hidden className="bg-grid absolute inset-0 opacity-60" />
            <div aria-hidden className="animate-drift absolute -top-20 -right-16 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" />
            <div className="relative">
              <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase">
                {opts.names && quote.status !== "accepted" ? `Quote total · ${opts.names[(opts.recommended ?? 1) - 1]}` : "Quote total"}
              </p>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                <CountUp value={quote.totalMinor} currency={cur} />
              </p>
              <p className="mt-2 text-sm text-chrome-soft">
                {formatMoney(quote.subtotalMinor, cur)} + {formatMoney(quote.taxMinor, cur)} tax · {quote.items.length}{" "}
                {quote.items.length === 1 ? "line" : "lines"}
              </p>
              {quote.depositPercent ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {quote.depositPercent}% deposit to start: {formatMoney(depositMinor(quote.totalMinor, quote.depositPercent), cur)}
                </p>
              ) : null}
            </div>
          </section>

          <LineItemsCard
            orgId={orgId}
            parentField="quoteId"
            parentId={quote.id}
            currency={cur}
            items={quote.items}
            totals={quote}
            editable={editable}
            lockedHint={quote.status === "draft" ? undefined : "Sent quotes are locked. Move it back to draft to change the lines."}
            actions={{ add: addQuoteItem, update: updateQuoteItem, remove: deleteQuoteItem }}
            catalog={catalog}
            priceListHref={`/o/${orgId}/settings#price-list`}
            options={opts.ready ? { names: opts.names, recommended: opts.recommended, totals: optionTotals, extrasMinor } : undefined}
          />

          {opts.ready && (editable || opts.names || extrasMinor > 0) ? (
            <OptionsCard
              orgId={orgId}
              quoteId={quote.id}
              options={opts}
              items={quote.items}
              editable={editable}
              currency={cur}
              customerFirstName={quote.customerName.split(" ")[0]}
              accepted={quote.status === "accepted"}
            />
          ) : null}

          {photos.ready ? (
            <PhotosCard orgId={orgId} parentField="quoteId" parentId={quote.id} photos={photos.photos} editable={canWrite} kind="quote" />
          ) : null}

          {quote.notes && !editable ? (
            <Card>
              <CardHeader title="Note to the customer" />
              <CardBody><p className="leading-relaxed whitespace-pre-wrap break-words">{quote.notes}</p></CardBody>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          {/* Next step, by status */}
          {quote.status === "draft" && canWrite ? (
            <Card className="animate-enter overflow-hidden" style={stagger(1)}>
              <CardBody className="py-5">
                <p className="flex items-center gap-2 font-semibold"><Icon name="send" className="h-5 w-5 text-brand-600" /> <T>Ready to send?</T></p>
                <p className="mt-1 text-sm text-ink-soft">
                  {quote.items.length === 0
                    ? "Add at least one line first."
                    : "You'll get a link to send by WhatsApp or email. The customer can accept it from their phone."}
                </p>
                {quote.items.length > 0 ? (
                  <div className="mt-4">
                    <StatusButton orgId={orgId} quoteId={quote.id} status="sent" variant="primary" className="w-full">
                      Send quote <Icon name="arrowRight" className="h-4 w-4" />
                    </StatusButton>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          {quote.status === "sent" ? (
            <section className="animate-enter-scale relative overflow-hidden rounded-2xl hero-panel bg-chrome p-5 text-white shadow-glow">
              <div className="relative">
                <p className="flex items-center gap-2 font-semibold">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-amber-400" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
                  </span>
                  Waiting for {quote.customerName.split(" ")[0]}
                </p>
                <p className="mt-1 mb-4 text-sm text-chrome-soft">
                  Sent {quote.sentAt ? dateTime(quote.sentAt, tz) : ""}. Share the link below.
                </p>
                <ViewedStatus views={quote.views} timeZone={tz} />
                <SharePanel
                  url={publicUrl}
                  subject={`Your quote: ${quote.title}`}
                  message={`Hi ${quote.customerName.split(" ")[0]}, here is your quote for "${quote.title}" from ${organization.name}. You can view and accept it here: ${publicUrl}`}
                  email={quote.customerEmail}
                  phone={contact?.phone ?? lead?.phone ?? null}
                />
                <SendToCustomer
                  orgId={orgId}
                  kind="quote"
                  id={quote.id}
                  email={quote.customerEmail}
                  phone={contact?.phone || lead?.phone || null}
                  channels={channels}
                  sent={sent}
                  timeZone={tz}
                  canSend={canWrite}
                />
                {canWrite && quote.sentAt && waitedDays(quote.sentAt) >= 2 ? (
                  <ChaseDetails
                    c={{
                      orgId,
                      kind: "quote",
                      id: quote.id,
                      label: "",
                      title: quote.title,
                      overdueSince: null,
                      url: publicUrl,
                      business: organization.name,
                      customerName: quote.customerName,
                      email: quote.customerEmail,
                      phone: contact?.phone || lead?.phone || null,
                      timeZone: tz,
                    }}
                  />
                ) : null}
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-brand-400 hover:underline">
                  See what the customer sees <Icon name="arrowRight" className="h-4 w-4" />
                </a>
              </div>
            </section>
          ) : null}

          {quote.status === "accepted" ? (
            <section id="invoice" className="animate-enter-scale relative scroll-mt-20 overflow-hidden rounded-2xl hero-panel bg-chrome p-5 text-white shadow-glow">
              <span className="animate-pop relative grid h-12 w-12 place-items-center rounded-full bg-brand-500 text-white shadow-lg">
                <Icon name="check" className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <p className="relative mt-3 text-lg font-semibold"><T>Quote accepted</T></p>
              <p className="relative text-sm text-chrome-soft">
                {quote.respondedAt ? dateTime(quote.respondedAt, tz) : ""} · {formatMoney(quote.totalMinor, cur)}
              </p>
              {quote.acceptedName ? (
                <p className="relative mt-3 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm">
                  <Icon name="pencil" className="h-4 w-4 text-chrome-good" />
                  <span>
                    Signed by <span className="font-semibold">{quote.acceptedName}</span>
                  </span>
                </p>
              ) : null}
              {canWrite ? (
                invoices.length > 0 ? (
                  <Link href={`/o/${orgId}/invoices/${invoices[0].id}`} className={buttonClasses("secondary", "md", "relative mt-4 w-full border-transparent")}>
                    <Icon name="receipt" className="h-4 w-4" /> Open invoice {invoiceNumber(invoices[0].number)}
                  </Link>
                ) : (
                  <ActionForm action={invoiceQuote} className="relative mt-4 space-y-2">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="quoteId" value={quote.id} />
                    <SubmitButton variant="secondary" className="w-full border-transparent" pendingLabel="Creating invoice…">
                      <Icon name="receipt" className="h-4 w-4" /> <T>Create invoice from this quote</T>
                    </SubmitButton>
                  </ActionForm>
                )
              ) : null}
              {canWrite ? (
                jobId ? (
                  <Link href={`/o/${orgId}/jobs/${jobId}`} className={buttonClasses("onDark", "md", "relative mt-2 w-full")}>
                    <Icon name="briefcase" className="h-4 w-4" /> <T>Open the job</T>
                  </Link>
                ) : (
                  <ActionForm action={planJobFromQuote} className="relative mt-2 space-y-2">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="quoteId" value={quote.id} />
                    <SubmitButton variant="onDark" className="w-full" pendingLabel="Planning…">
                      <Icon name="briefcase" className="h-4 w-4" /> <T>Plan the job</T>
                    </SubmitButton>
                  </ActionForm>
                )
              ) : null}
              {lead && !lead.contactId ? (
                <Link href={`/o/${orgId}/leads/${lead.id}`} className="relative mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-white hover:underline">
                  Turn the lead into a customer <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
              ) : null}
            </section>
          ) : null}

          {quote.status === "declined" ? (
            <Card>
              <CardBody className="py-5">
                <p className="flex items-center gap-2 font-semibold"><Icon name="x" className="h-5 w-5 text-red-600" /> <T>Declined</T></p>
                <p className="mt-1 text-sm text-ink-soft">
                  {quote.respondedAt ? dateTime(quote.respondedAt, tz) : ""}. Move it back to draft to revise and send again.
                </p>
                {quote.declineReason ? (
                  <blockquote className="mt-3 rounded-xl bg-muted px-3.5 py-2.5 text-[15px]">
                    <span className="block text-xs text-ink-soft"><T>Their reason</T></span>“{quote.declineReason}”
                  </blockquote>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          {quote.status !== "draft" ? (
            <Card id="messages">
              <CardHeader
                title="Messages"
                description={quote.messages.length ? undefined : `${quote.customerName.split(" ")[0]} can ask questions from the quote link.`}
                action={awaitingReply ? <Badge tone="amber" dot><T>Needs a reply</T></Badge> : undefined}
              />
              <CardBody className="space-y-5">
                <MessageThread
                  messages={quote.messages}
                  viewer="business"
                  businessName={organization.name}
                  customerName={quote.customerName}
                  timeZone={tz}
                />
                {canWrite ? <ReplyForm orgId={orgId} quoteId={quote.id} customerName={quote.customerName.split(" ")[0]} /> : null}
              </CardBody>
            </Card>
          ) : null}

          {canWrite && quote.status !== "draft" ? (
            <Card>
              <CardHeader title="Update status" description="If the customer answered by phone or in person." />
              <CardBody className="space-y-2">
                {quote.status !== "accepted" ? (
                  <StatusButton orgId={orgId} quoteId={quote.id} status="accepted" className="w-full">
                    <Icon name="check" className="h-4 w-4 text-brand-600" /> <T>Mark as accepted</T>
                  </StatusButton>
                ) : null}
                {quote.status !== "declined" ? (
                  <StatusButton orgId={orgId} quoteId={quote.id} status="declined" className="w-full">
                    <Icon name="x" className="h-4 w-4 text-red-600" /> <T>Mark as declined</T>
                  </StatusButton>
                ) : null}
                <StatusButton orgId={orgId} quoteId={quote.id} status="draft" variant="ghost" className="w-full">
                  <Icon name="pencil" className="h-4 w-4" /> <T>Back to draft to edit</T>
                </StatusButton>
              </CardBody>
            </Card>
          ) : null}

          {editable && quote.depositsReady ? (
            <Card>
              <CardHeader title="Deposit" description="Ask for part of the money before you start. The invoice keeps it." />
              <CardBody>
                <DepositForm
                  action={setQuoteDeposit}
                  orgId={orgId}
                  parentField="quoteId"
                  parentId={quote.id}
                  depositPercent={quote.depositPercent}
                  totalMinor={quote.totalMinor}
                  currency={cur}
                />
              </CardBody>
            </Card>
          ) : null}

          {/* Details */}
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              {editable ? (
                <ActionForm action={updateQuote}>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="quoteId" value={quote.id} />
                  <QuoteFields defaults={quote} />
                  <SubmitButton variant="secondary" className="w-full"><T>Save details</T></SubmitButton>
                </ActionForm>
              ) : (
                <dl className="space-y-3 text-sm">
                  <div><dt className="text-ink-soft"><T>Customer</T></dt><dd>{quote.customerName}</dd></div>
                  <div><dt className="text-ink-soft"><T>Email</T></dt><dd className="break-all">{quote.customerEmail ?? "—"}</dd></div>
                  <div>
                    <dt className="text-ink-soft"><T>Valid until</T></dt>
                    <dd>{quote.validUntil ? new Date(`${quote.validUntil}T12:00:00Z`).toLocaleDateString("en", { dateStyle: "medium" }) : "No end date"}</dd>
                  </div>
                  <div><dt className="text-ink-soft"><T>Created</T></dt><dd>{dateTime(quote.createdAt, tz)}</dd></div>
                </dl>
              )}
            </CardBody>
          </Card>

          {canWrite ? (
            <ActionForm action={duplicateQuote} hideSuccess className="space-y-1">
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="quoteId" value={quote.id} />
              <SubmitButton variant="secondary" className="w-full" pendingLabel="Copying…">
                <Icon name="plus" className="h-4 w-4" /> <T>Duplicate as new draft</T>
              </SubmitButton>
              <InlineFormMessage />
            </ActionForm>
          ) : null}

          {canWrite && quote.items.length > 0 ? (
            <details className="group rounded-2xl border border-line bg-surface">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <Icon name="repeat" className="h-4 w-4 text-violet-600" /> Save as template
                <Icon name="chevronRight" className="ml-auto h-4 w-4 text-ink-faint transition-transform group-open:rotate-90" />
              </summary>
              <div className="border-t border-line/70 px-4 py-4">
                <ActionForm action={saveQuoteTemplate}>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="quoteId" value={quote.id} />
                  <TextField name="name" label="Template name" defaultValue={quote.title} maxLength={100} autoComplete="off" hint="Lines, options, note and deposit are saved. The customer isn't." />
                  <SubmitButton variant="secondary" size="sm" pendingLabel="Saving…"><T>Save template</T></SubmitButton>
                </ActionForm>
                <Link href={`/o/${orgId}/quotes/templates`} className="mt-2 inline-flex min-h-10 items-center text-sm text-ink-soft hover:text-ink">
                  Your templates <Icon name="arrowRight" className="ml-1 h-4 w-4" />
                </Link>
              </div>
            </details>
          ) : null}

          {canDelete ? (
            <Confirm label="Delete quote…">
              <ActionForm action={deleteQuote}>
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="quoteId" value={quote.id} />
                <SubmitButton variant="danger" className="w-full" pendingLabel="Deleting…"><T>Yes, delete this quote</T></SubmitButton>
              </ActionForm>
            </Confirm>
          ) : null}
        </div>
      </div>
    </>
  );
}
