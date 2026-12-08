import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { ItemFields } from "@/components/quotes/item-fields";
import { QuoteFields } from "@/components/quotes/quote-fields";
import { SharePanel } from "@/components/quotes/share-panel";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { CountUp } from "@/components/ui/count-up";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";
import { formatMoney, formatPercent, formatQuantity, minorToInput } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import type { QuoteStatus } from "@/lib/types";
import { getContact } from "@/modules/contacts/queries";
import { getLead } from "@/modules/leads/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { addQuoteItem, deleteQuote, deleteQuoteItem, setQuoteStatus, updateQuote, updateQuoteItem } from "@/modules/quotes/actions";
import { getQuote } from "@/modules/quotes/queries";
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
  const [lead, contact] = await Promise.all([
    quote.leadId ? getLead(orgId, quote.leadId) : null,
    quote.contactId ? getContact(orgId, quote.contactId) : null,
  ]);
  const canWrite = can.writeQuotes(role);
  const editable = canWrite && quote.status === "draft";
  const canDelete = quote.status === "draft" ? canWrite : can.deleteAnyQuote(role);
  const meta = QUOTE_STATUS_META[quote.status];
  const tz = organization.timezone;
  const cur = quote.currencyCode;
  const publicUrl = `${env.siteUrl}/q/${quote.publicKey}`;
  const lastTax = quote.items.at(-1)?.taxRateBp;

  return (
    <>
      <Link href={`/o/${orgId}/quotes`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> Quotes
      </Link>

      <header className="mb-5">
        <p className="font-mono text-xs text-ink-faint">{quoteNumber(quote.number)}</p>
        <h1 className="mt-0.5 text-[26px] leading-tight font-semibold tracking-tight break-words sm:text-3xl">{quote.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
          <span>for {quote.customerName}</span>
          {lead ? (
            <Link href={`/o/${orgId}/leads/${lead.id}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Icon name="leads" className="h-4 w-4" /> Lead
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
          {/* Total */}
          <section className="animate-enter relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-raised" style={stagger(0)}>
            <div aria-hidden className="bg-grid absolute inset-0 opacity-60" />
            <div aria-hidden className="animate-drift absolute -top-20 -right-16 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" />
            <div className="relative">
              <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase">Quote total</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                <CountUp value={quote.totalMinor} currency={cur} />
              </p>
              <p className="mt-2 text-sm text-chrome-soft">
                {formatMoney(quote.subtotalMinor, cur)} + {formatMoney(quote.taxMinor, cur)} tax · {quote.items.length}{" "}
                {quote.items.length === 1 ? "line" : "lines"}
              </p>
            </div>
          </section>

          {/* Lines */}
          <Card className="animate-enter" style={stagger(1)}>
            <CardHeader
              title="Lines"
              description={editable ? "Tap a line to change it." : quote.status === "draft" ? undefined : "Sent quotes are locked. Move it back to draft to change the lines."}
            />
            {quote.items.length > 0 ? (
              <ol className="divide-y divide-line/70">
                {quote.items.map((item, i) => {
                  const row = (
                    <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-ink-soft tabular-nums">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium break-words">{item.description}</p>
                        <p className="mt-0.5 text-sm text-ink-soft tabular-nums">
                          {formatQuantity(item.quantity)} × {formatMoney(item.unitPriceMinor, cur)}
                          {item.taxRateBp ? ` · ${formatPercent(item.taxRateBp)} tax` : ""}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums">{formatMoney(item.subtotalMinor, cur)}</span>
                    </div>
                  );
                  return (
                    <li key={item.id} className="animate-enter" style={stagger(i + 2)}>
                      {editable ? (
                        <details className="group">
                          <summary className="cursor-pointer list-none transition-colors hover:bg-muted/60 [&::-webkit-details-marker]:hidden">{row}</summary>
                          <div className="space-y-3 border-t border-line/70 bg-muted/40 px-4 py-4 sm:px-5">
                            <ActionForm action={updateQuoteItem} hideSuccess>
                              <input type="hidden" name="organizationId" value={orgId} />
                              <input type="hidden" name="quoteId" value={quote.id} />
                              <input type="hidden" name="itemId" value={item.id} />
                              <ItemFields
                                currency={cur}
                                defaults={{
                                  description: item.description,
                                  quantity: formatQuantity(item.quantity),
                                  unitPrice: minorToInput(item.unitPriceMinor, cur),
                                  taxRate: String(item.taxRateBp / 100),
                                }}
                              />
                              <SubmitButton size="sm" pendingLabel="Saving…">Save line</SubmitButton>
                            </ActionForm>
                            <ActionForm action={deleteQuoteItem} hideSuccess className="space-y-1">
                              <input type="hidden" name="organizationId" value={orgId} />
                              <input type="hidden" name="quoteId" value={quote.id} />
                              <input type="hidden" name="itemId" value={item.id} />
                              <InlineFormMessage />
                              <SubmitButton variant="ghost" size="sm" className="-ml-3 text-red-700" pendingLabel="Removing…">
                                <Icon name="trash" className="h-4 w-4" /> Remove line
                              </SubmitButton>
                            </ActionForm>
                          </div>
                        </details>
                      ) : (
                        row
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <CardBody>
                <p className="text-sm text-ink-soft">No lines yet. Add the work, materials or fees below.</p>
              </CardBody>
            )}
            {quote.items.length > 0 ? (
              <div className="space-y-1 border-t border-line/70 bg-muted/40 px-4 py-3.5 text-sm sm:px-5">
                <p className="flex justify-between text-ink-soft"><span>Subtotal</span><span className="tabular-nums">{formatMoney(quote.subtotalMinor, cur)}</span></p>
                <p className="flex justify-between text-ink-soft"><span>Tax</span><span className="tabular-nums">{formatMoney(quote.taxMinor, cur)}</span></p>
                <p className="flex justify-between pt-1 text-base font-semibold"><span>Total</span><span className="tabular-nums">{formatMoney(quote.totalMinor, cur)}</span></p>
              </div>
            ) : null}
            {editable ? (
              <CardBody className="border-t border-line/70">
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon name="plus" className="h-4 w-4 text-brand-600" /> Add a line</p>
                <ActionForm action={addQuoteItem} hideSuccess>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="quoteId" value={quote.id} />
                  <ItemFields currency={cur} defaults={{ taxRate: lastTax ? String(lastTax / 100) : "" }} />
                  <SubmitButton variant="secondary" className="w-full sm:w-auto" pendingLabel="Adding…">Add line</SubmitButton>
                </ActionForm>
              </CardBody>
            ) : null}
          </Card>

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
                <p className="flex items-center gap-2 font-semibold"><Icon name="send" className="h-5 w-5 text-brand-600" /> Ready to send?</p>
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
            <section className="animate-enter-scale relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-raised">
              <div aria-hidden className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-amber-400/20 blur-3xl" />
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
                <SharePanel
                  url={publicUrl}
                  title={quote.title}
                  organizationName={organization.name}
                  customerName={quote.customerName}
                  email={quote.customerEmail}
                  phone={contact?.phone ?? lead?.phone ?? null}
                />
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-brand-400 hover:underline">
                  See what the customer sees <Icon name="arrowRight" className="h-4 w-4" />
                </a>
              </div>
            </section>
          ) : null}

          {quote.status === "accepted" ? (
            <section className="animate-enter-scale relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-5 text-white shadow-raised">
              <div aria-hidden className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-white/20 blur-3xl" />
              <span className="animate-pop relative grid h-12 w-12 place-items-center rounded-full bg-white text-brand-600 shadow-lg">
                <Icon name="check" className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <p className="relative mt-3 text-lg font-semibold">Quote accepted</p>
              <p className="relative text-sm text-brand-50/90">
                {quote.respondedAt ? dateTime(quote.respondedAt, tz) : ""} · {formatMoney(quote.totalMinor, cur)}
              </p>
              {lead && !lead.contactId ? (
                <Link href={`/o/${orgId}/leads/${lead.id}`} className={buttonClasses("secondary", "md", "relative mt-4 w-full border-transparent")}>
                  Turn the lead into a customer <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
              ) : null}
            </section>
          ) : null}

          {quote.status === "declined" ? (
            <Card>
              <CardBody className="py-5">
                <p className="flex items-center gap-2 font-semibold"><Icon name="x" className="h-5 w-5 text-red-600" /> Declined</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {quote.respondedAt ? dateTime(quote.respondedAt, tz) : ""}. Move it back to draft to revise and send again.
                </p>
              </CardBody>
            </Card>
          ) : null}

          {canWrite && quote.status !== "draft" ? (
            <Card>
              <CardHeader title="Update status" description="If the customer answered by phone or in person." />
              <CardBody className="space-y-2">
                {quote.status !== "accepted" ? (
                  <StatusButton orgId={orgId} quoteId={quote.id} status="accepted" className="w-full">
                    <Icon name="check" className="h-4 w-4 text-brand-600" /> Mark as accepted
                  </StatusButton>
                ) : null}
                {quote.status !== "declined" ? (
                  <StatusButton orgId={orgId} quoteId={quote.id} status="declined" className="w-full">
                    <Icon name="x" className="h-4 w-4 text-red-600" /> Mark as declined
                  </StatusButton>
                ) : null}
                <StatusButton orgId={orgId} quoteId={quote.id} status="draft" variant="ghost" className="w-full">
                  <Icon name="pencil" className="h-4 w-4" /> Back to draft to edit
                </StatusButton>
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
                  <SubmitButton variant="secondary" className="w-full">Save details</SubmitButton>
                </ActionForm>
              ) : (
                <dl className="space-y-3 text-sm">
                  <div><dt className="text-ink-soft">Customer</dt><dd>{quote.customerName}</dd></div>
                  <div><dt className="text-ink-soft">Email</dt><dd className="break-all">{quote.customerEmail ?? "—"}</dd></div>
                  <div>
                    <dt className="text-ink-soft">Valid until</dt>
                    <dd>{quote.validUntil ? new Date(`${quote.validUntil}T12:00:00Z`).toLocaleDateString("en", { dateStyle: "medium" }) : "No end date"}</dd>
                  </div>
                  <div><dt className="text-ink-soft">Created</dt><dd>{dateTime(quote.createdAt, tz)}</dd></div>
                </dl>
              )}
            </CardBody>
          </Card>

          {canDelete ? (
            <Confirm label="Delete quote…">
              <ActionForm action={deleteQuote}>
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="quoteId" value={quote.id} />
                <SubmitButton variant="danger" className="w-full" pendingLabel="Deleting…">Yes, delete this quote</SubmitButton>
              </ActionForm>
            </Confirm>
          ) : null}
        </div>
      </div>
    </>
  );
}
