import Link from "next/link";
import { BusinessMark, SentWith } from "@/components/documents/public-shell";
import { Icon } from "@/components/icons";
import { intlLocale, longDate, t, type Locale } from "@/lib/i18n/public";
import { formatMoney } from "@/lib/money";
import { invoiceNumber } from "@/modules/invoices/status";
import type { CustomerPortal } from "@/modules/portal/queries";
import { quoteNumber } from "@/modules/quotes/status";

const QUOTE_STATUS: Record<string, string> = { sent: "Waiting for your answer", accepted: "Accepted", declined: "Declined" };
const INVOICE_STATUS: Record<string, string> = { sent: "To pay", paid: "Paid", void: "Cancelled", issued: "Credit note" };

/** Every quote and invoice a business sent one customer, newest first, each opening its own page. */
export function CustomerPortalView({ portal, locale }: { portal: CustomerPortal; locale: Locale }) {
  const tr = (text: string, vars?: Record<string, string | number>) => t(locale, text, vars);
  const L = intlLocale(locale);
  const money = (minor: number, cur: string) => formatMoney(minor, cur, { locale: L });
  const toPay = portal.invoices.filter((i) => i.status === "sent" && !i.credit);
  const row = "flex items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/60";

  return (
    <article lang={locale} className="mx-auto max-w-2xl space-y-4">
      <header className="overflow-hidden rounded-3xl bg-surface shadow-paper">
        {portal.brand_color ? <div aria-hidden className="h-1.5" style={{ backgroundColor: portal.brand_color }} /> : null}
        <div className="flex items-center gap-4 p-6 sm:p-8">
          <BusinessMark name={portal.business} logo={portal.logo} />
          <div className="min-w-0">
            <p className="text-sm text-ink-soft">{portal.business}</p>
            <h1 className="text-[26px] leading-tight break-words">{tr("Your quotes and invoices")}</h1>
            <p className="mt-0.5 text-sm text-ink-soft">{portal.customer}</p>
          </div>
        </div>
        {toPay.length ? (
          <p className="border-t border-line bg-amber-50 px-6 py-3 text-sm text-amber-900 sm:px-8">
            {tr("{count} to pay", { count: toPay.length })}
          </p>
        ) : null}
      </header>

      <section className="overflow-hidden rounded-3xl bg-surface shadow-paper">
        <h2 className="px-5 pt-5 pb-2 text-lg">{tr("Invoices")}</h2>
        {portal.invoices.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {portal.invoices.map((i) => (
              <li key={i.public_key}>
                <Link href={`/i/${i.public_key}?lang=${locale}`} className={row}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft"><Icon name="receipt" className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.title}</span>
                    <span className="block truncate text-sm text-ink-soft">
                      {invoiceNumber(i.number)}
                      {i.issue_date ? ` · ${longDate(i.issue_date, locale)}` : ""}
                      {i.status === "sent" && i.due_date && !i.credit ? ` · ${tr("due {date}", { date: longDate(i.due_date, locale) })}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular-nums">{i.credit ? "−" : ""}{money(i.total_minor, i.currency_code)}</span>
                    <span className={i.status === "sent" && !i.credit ? "text-xs font-medium text-amber-700" : "text-xs text-ink-soft"}>
                      {tr(i.credit ? "Credit note" : (INVOICE_STATUS[i.status] ?? i.status))}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 pb-5 text-sm text-ink-soft">{tr("Nothing here yet.")}</p>
        )}
      </section>

      <section className="overflow-hidden rounded-3xl bg-surface shadow-paper">
        <h2 className="px-5 pt-5 pb-2 text-lg">{tr("Quotes")}</h2>
        {portal.quotes.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {portal.quotes.map((q) => (
              <li key={q.public_key}>
                <Link href={`/q/${q.public_key}?lang=${locale}`} className={row}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft"><Icon name="quote" className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{q.title}</span>
                    <span className="block truncate text-sm text-ink-soft">{q.number ? quoteNumber(q.number) : ""} · {longDate(q.date, locale)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular-nums">{money(q.total_minor, q.currency_code)}</span>
                    <span className={q.status === "sent" ? "text-xs font-medium text-amber-700" : "text-xs text-ink-soft"}>{tr(QUOTE_STATUS[q.status] ?? q.status)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 pb-5 text-sm text-ink-soft">{tr("Nothing here yet.")}</p>
        )}
      </section>

      {portal.sent_with ? <SentWith label={tr("Sent with")} /> : null}
    </article>
  );
}
