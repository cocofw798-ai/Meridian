import { Parties } from "@/components/documents/parties";
import { PublicPhotos } from "@/components/photos/public-photos";
import type { DocumentPhoto } from "@/modules/photos/queries";
import { BusinessMark } from "@/components/documents/public-shell";
import { RecordView } from "@/components/documents/record-view";
import { Icon } from "@/components/icons";
import { PayQr } from "@/components/invoices/pay-qr";
import { PrintButton } from "@/components/quotes/respond";
import { CopyButton } from "@/components/ui/copy-button";
import { intlLocale, longDate, t, type Locale } from "@/lib/i18n/public";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { inkOn } from "@/lib/color";
import { epcPayload, findIban } from "@/lib/payment-qr";
import type { PublicBalance, PublicInvoice } from "@/modules/invoices/queries";
import { amountDueNow, invoiceNumber } from "@/modules/invoices/status";

/**
 * The invoice as the customer sees it, in their language (`locale`).
 * `demo` leaves out view tracking, for previews.
 */
export function PublicInvoiceView({
  inv,
  publicKey: key,
  logo = null,
  locale = "en",
  demo = false,
  brandColor = null,
  paymentLink = null,
  balance = null,
  photos = [],
  reviewLink = null,
}: {
  inv: PublicInvoice;
  publicKey: string;
  logo?: string | null;
  locale?: Locale;
  demo?: boolean;
  /** Pro: the business's colour and its own payment link. */
  brandColor?: string | null;
  paymentLink?: string | null;
  /** Deposit and payments so far (null before the payments migration). */
  balance?: PublicBalance | null;
  /** The business's photos, shown under the lines. */
  photos?: DocumentPhoto[];
  /** Where a paying customer can leave a review. */
  reviewLink?: string | null;
}) {
  const tr = (text: string, vars?: Record<string, string | number>) => t(locale, text, vars);
  const day = (iso: string) => longDate(iso, locale);
  const L = intlLocale(locale);
  const money = (minor: number) => formatMoney(minor, inv.currency_code, { locale: L });
  const total = money(inv.total_minor);
  const paidMinor = balance?.paid_minor ?? 0;
  const creditedMinor = balance?.credited_minor ?? 0;
  const depositPercent = balance?.deposit_percent ?? null;
  // A credit note: corrects invoice number `creditFor`.
  const creditFor = balance?.credit_for ?? null;
  const isCredit = creditFor !== null;
  const creditForNumber = creditFor !== null ? invoiceNumber(creditFor) : "";
  const creditedInFull = inv.status === "paid" && paidMinor === 0 && creditedMinor > 0 && creditedMinor >= inv.total_minor;
  const dueNow = amountDueNow({ status: inv.status, totalMinor: inv.total_minor, paidMinor, creditedMinor, depositPercent });
  // What to pay now: the deposit while it's open, otherwise what is left.
  const askMinor = inv.status === "sent" ? dueNow.amountMinor : inv.total_minor;
  const ask = money(askMinor);
  const payments = balance?.payments ?? [];
  const number = invoiceNumber(inv.number);
  const [payBefore, payAfter = ""] = tr("Please mention {number} with your payment.").split("{number}");
  const iban = inv.status === "sent" && inv.payment_details ? findIban(inv.payment_details) : null;
  const qr = iban
    ? epcPayload({ name: inv.organization_name, iban, amountMinor: askMinor, currency: inv.currency_code, reference: number })
    : null;

  return (
    <article lang={locale} className="mx-auto max-w-2xl">
      {demo ? null : <RecordView kind="invoice" publicKey={key} />}
      <header className="animate-enter flex items-center gap-3.5 px-1 text-ink">
        <BusinessMark name={inv.organization_name} logo={logo} />
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">{isCredit ? tr("A credit note from") : tr("An invoice from")}</p>
          <h1 className="truncate text-[28px] leading-tight sm:text-4xl">{inv.organization_name}</h1>
        </div>
      </header>

      <div className="animate-enter-scale mt-8 overflow-hidden rounded-2xl bg-surface shadow-paper print:mt-5 print:overflow-visible print:shadow-none" style={stagger(1)}>
        {brandColor ? <div aria-hidden className="h-1.5 print:h-1" style={{ backgroundColor: brandColor }} /> : null}
        {creditedInFull ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">{tr("Credited in full. Nothing is due.")}</div>
        ) : inv.status === "paid" ? (
          <div className="flex items-center gap-3 bg-brand-500 px-5 py-4 text-white sm:px-7">
            <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600">
              <Icon name="check" className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-semibold">{tr("Paid, thank you!")}</p>
              {inv.paid_at ? <p className="text-sm text-brand-50/90">{day(inv.paid_at)}</p> : null}
            </div>
            {reviewLink && !isCredit ? (
              <a
                href={reviewLink}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 print:hidden"
              >
                <Icon name="sparkles" className="h-4 w-4" /> {tr("Leave a review")}
              </a>
            ) : null}
          </div>
        ) : inv.status === "void" ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">
            {isCredit ? tr("This credit note has been cancelled.") : tr("This invoice has been cancelled. Nothing is due.")}
          </div>
        ) : inv.overdue ? (
          <div className="bg-red-50 px-5 py-4 text-sm text-red-900 sm:px-7">{tr("This invoice was due on {date}.", { date: inv.due_date ? day(inv.due_date) : "" })}</div>
        ) : null}

        <div className="px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-ink-faint">{number}</p>
              <h2 className="mt-1 font-display text-2xl leading-tight break-words">{inv.title}</h2>
              <p className="mt-1 text-sm text-ink-soft">{tr("For {name}", { name: inv.customer_name })}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-soft">
                {isCredit
                  ? tr("Credit note")
                  : inv.status !== "sent"
                    ? tr("Total")
                    : dueNow.isDeposit
                      ? tr("Deposit due now")
                      : paidMinor + creditedMinor > 0
                        ? tr("Still to pay")
                        : tr("Amount due")}
              </p>
              <p className={`font-display text-4xl tabular-nums ${inv.status === "void" ? "text-ink-faint line-through" : ""}`}>
                {isCredit ? `−${total}` : inv.status === "sent" ? ask : total}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4 text-sm">
            <div><dt className="text-ink-soft">{isCredit ? tr("Credit note date") : tr("Invoice date")}</dt><dd className="font-medium">{inv.issue_date ? day(inv.issue_date) : "—"}</dd></div>
            {isCredit ? (
              <div><dt className="text-ink-soft">{tr("Corrects invoice")}</dt><dd className="font-mono font-medium">{creditForNumber}</dd></div>
            ) : (
              <div><dt className="text-ink-soft">{tr("Due date")}</dt><dd className="font-medium">{inv.due_date ? day(inv.due_date) : "—"}</dd></div>
            )}
          </dl>

          <Parties organizationName={inv.organization_name} business={inv.business} customer={{ name: inv.customer_name, address: inv.customer_address }} locale={locale} />

          <ol className="mt-6 divide-y divide-line/70 border-y border-line/70">
            {inv.items.map((item, i) => (
              <li key={i} className="animate-enter flex items-start gap-3 py-3.5 break-inside-avoid" style={stagger(i + 2)}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{item.description}</p>
                  <p className="mt-0.5 text-sm text-ink-soft tabular-nums">
                    {formatQuantity(item.quantity, L)} × {money(item.unit_price_minor)}
                    {item.tax_rate_bp ? ` · ${tr("{rate} tax", { rate: formatPercent(item.tax_rate_bp, L) })}` : ""}
                  </p>
                </div>
                <span className="font-medium tabular-nums">{money(item.subtotal_minor)}</span>
              </li>
            ))}
          </ol>

          <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-sm break-inside-avoid">
            <p className="flex justify-between text-ink-soft"><span>{tr("Subtotal")}</span><span className="tabular-nums">{money(inv.subtotal_minor)}</span></p>
            <p className="flex justify-between text-ink-soft"><span>{tr("Tax")}</span><span className="tabular-nums">{money(inv.tax_minor)}</span></p>
            <p className="flex justify-between border-t border-line pt-2 font-display text-xl"><span>{tr("Total")}</span><span className="tabular-nums">{isCredit ? `−${total}` : total}</span></p>
            {depositPercent && inv.status !== "void" ? (
              <p className="flex justify-between text-ink-soft">
                <span>{tr("Deposit ({percent})", { percent: formatPercent(depositPercent * 100, L) })}</span>
                <span className="tabular-nums">{money(Math.round((inv.total_minor * depositPercent) / 100))}</span>
              </p>
            ) : null}
            {creditedMinor > 0 && inv.status !== "void" ? (
              <p className="flex justify-between text-ink-soft"><span>{tr("Credited")}</span><span className="tabular-nums">−{money(creditedMinor)}</span></p>
            ) : null}
            {paidMinor > 0 && inv.status === "sent" ? (
              <p className="flex justify-between text-ink-soft"><span>{tr("Paid so far")}</span><span className="tabular-nums">−{money(paidMinor)}</span></p>
            ) : null}
            {paidMinor + creditedMinor > 0 && inv.status === "sent" ? (
              <p className="flex justify-between font-semibold"><span>{tr("Still to pay")}</span><span className="tabular-nums">{money(Math.max(0, inv.total_minor - paidMinor - creditedMinor))}</span></p>
            ) : null}
          </div>

          {isCredit && inv.status === "issued" ? (
            <p className="mt-6 rounded-2xl bg-muted p-4 text-sm break-inside-avoid">
              {tr("This credit note corrects invoice {number}: {amount} less to pay.", { number: creditForNumber.replace("-", "\u2011"), amount: total })}
            </p>
          ) : null}

          {payments.length > 0 && inv.status !== "void" ? (
            <div className="mt-6 rounded-2xl bg-muted p-4 text-sm break-inside-avoid">
              <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">{tr("Payments received")}</p>
              <ul className="mt-2 space-y-1.5">
                {payments.map((p, i) => (
                  <li key={i} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <Icon name="check" className="h-4 w-4 text-brand-600" strokeWidth={2.25} />
                      {day(p.paid_on)}
                    </span>
                    <span className="font-medium tabular-nums">{money(p.amount_minor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {dueNow.isDeposit ? (
            <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 break-inside-avoid">
              {tr("Please pay the deposit of {amount} first.", { amount: ask })}
            </p>
          ) : null}

          {inv.status === "sent" && paymentLink ? (
            <div className="mt-7 break-inside-avoid print:hidden">
              <a
                href={paymentLink}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 text-[17px] font-semibold shadow-soft-lg transition-transform hover:-translate-y-px active:scale-[.99]"
                style={{ backgroundColor: brandColor ?? "#18181b", color: inkOn(brandColor ?? "#18181b") }}
              >
                {tr("Pay online")} · <span className="tabular-nums">{ask}</span>
                <Icon name="arrowRight" className="h-5 w-5" />
              </a>
              <p className="mt-2 text-center text-xs text-ink-soft">{tr("Opens a secure payment page from {business}.", { business: inv.organization_name })}</p>
              {inv.payment_details ? <p className="mt-6 text-center text-xs font-medium tracking-wide text-ink-faint uppercase">{tr("Or pay by bank transfer")}</p> : null}
            </div>
          ) : null}

          {inv.status === "sent" && inv.payment_details ? (
            <div className="mt-7 rounded-2xl bg-chrome p-5 text-white break-inside-avoid print:bg-white print:text-ink print:ring-1 print:ring-line">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase print:text-ink-soft">{tr("How to pay")}</p>
                <CopyButton value={inv.payment_details} label={tr("Copy")} copiedLabel={tr("Copied")} />
              </div>
              <div className="sm:flex sm:items-start sm:gap-6">
                <div className="min-w-0 flex-1">
                  <p className="mt-2 font-mono text-[15px] leading-relaxed whitespace-pre-wrap break-words">{inv.payment_details}</p>
                  <p className="mt-3 text-sm text-chrome-soft print:text-ink-soft">
                    {payBefore}
                    <strong className="text-white print:text-ink">{number}</strong>
                    {payAfter}
                  </p>
                </div>
                {qr ? <PayQr payload={qr} label={tr("Scan with your banking app to pay")} /> : null}
              </div>
            </div>
          ) : null}

          <PublicPhotos publicKey={key} photos={photos} title={tr("Photos")} />

          {inv.notes ? (
            <div className="mt-6 rounded-2xl border border-line/80 p-4 break-inside-avoid">
              <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">{tr("Note from {business}", { business: inv.organization_name })}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{inv.notes}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
        <PrintButton label={tr("Print or save as PDF")} />
        <span className="text-xs text-ink-faint print:hidden">{tr("Secure link · only people with this link can see it")}</span>
      </div>
    </article>
  );
}
