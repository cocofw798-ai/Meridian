import type { Metadata } from "next";
import { Suspense } from "react";
import { Parties } from "@/components/documents/parties";
import { RecordView } from "@/components/documents/record-view";
import { Icon } from "@/components/icons";
import { BusinessMark, PublicShell, SentWith } from "@/components/documents/public-shell";
import { PrintButton } from "@/components/quotes/respond";
import { CopyButton } from "@/components/ui/copy-button";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, longDate, t } from "@/lib/i18n/public";
import { customerLocale } from "@/lib/i18n/server";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { getPublicInvoice } from "@/modules/invoices/queries";
import { getPublicLogo } from "@/modules/organizations/queries";
import { invoiceNumber } from "@/modules/invoices/status";

export const metadata: Metadata = {
  title: "Your invoice",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
  openGraph: { title: "Your invoice", description: "View the invoice and how to pay.", images: ["/og.png"] },
};

async function InvoiceDocument({ params, searchParams }: PageProps<"/i/[key]">) {
  const { key } = await params;
  const [inv, logo, locale] = await Promise.all([getPublicInvoice(key), getPublicLogo(key), customerLocale(searchParams)]);
  const tr = (text: string, vars?: Record<string, string | number>) => t(locale, text, vars);
  const day = (iso: string) => longDate(iso, locale);

  if (!inv) {
    return (
      <div lang={locale} className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-raised">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="receipt" /></span>
        <p className="mt-4 text-lg font-semibold">{tr("This invoice isn't available")}</p>
        <p className="mt-1 text-sm text-ink-soft">{tr("The link may be old, or the business is revising it. Please contact them for an up-to-date link.")}</p>
      </div>
    );
  }

  const L = intlLocale(locale);
  const money = (minor: number) => formatMoney(minor, inv.currency_code, { locale: L });
  const total = money(inv.total_minor);
  const number = invoiceNumber(inv.number);
  const [payBefore, payAfter = ""] = tr("Please mention {number} with your payment.").split("{number}");

  return (
    <>
    <article lang={locale} className="mx-auto max-w-2xl">
      <RecordView kind="invoice" publicKey={key} />
      <header className="animate-enter flex items-center gap-3.5 px-1 text-ink">
        <BusinessMark name={inv.organization_name} logo={logo} />
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">{tr("An invoice from")}</p>
          <h1 className="truncate text-[28px] leading-tight sm:text-4xl">{inv.organization_name}</h1>
        </div>
      </header>

      <div className="animate-enter-scale mt-8 overflow-hidden rounded-2xl bg-surface shadow-raised print:mt-5 print:overflow-visible print:shadow-none" style={stagger(1)}>
        {inv.status === "paid" ? (
          <div className="flex items-center gap-3 bg-brand-500 px-5 py-4 text-white sm:px-7">
            <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600">
              <Icon name="check" className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-semibold">{tr("Paid, thank you!")}</p>
              {inv.paid_at ? <p className="text-sm text-brand-50/90">{day(inv.paid_at)}</p> : null}
            </div>
          </div>
        ) : inv.status === "void" ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">{tr("This invoice has been cancelled. Nothing is due.")}</div>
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
              <p className="text-xs text-ink-soft">{inv.status === "sent" ? tr("Amount due") : tr("Total")}</p>
              <p className={`font-display text-4xl tabular-nums ${inv.status === "void" ? "text-ink-faint line-through" : ""}`}>{total}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4 text-sm">
            <div><dt className="text-ink-soft">{tr("Invoice date")}</dt><dd className="font-medium">{inv.issue_date ? day(inv.issue_date) : "—"}</dd></div>
            <div><dt className="text-ink-soft">{tr("Due date")}</dt><dd className="font-medium">{inv.due_date ? day(inv.due_date) : "—"}</dd></div>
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
            <p className="flex justify-between border-t border-line pt-2 font-display text-xl"><span>{tr("Total")}</span><span className="tabular-nums">{total}</span></p>
          </div>

          {inv.status === "sent" && inv.payment_details ? (
            <div className="mt-7 rounded-2xl bg-chrome p-5 text-white break-inside-avoid print:bg-white print:text-ink print:ring-1 print:ring-line">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase print:text-ink-soft">{tr("How to pay")}</p>
                <CopyButton value={inv.payment_details} label={tr("Copy")} copiedLabel={tr("Copied")} />
              </div>
              <p className="mt-2 font-mono text-[15px] leading-relaxed whitespace-pre-wrap break-words">{inv.payment_details}</p>
              <p className="mt-3 text-sm text-chrome-soft print:text-ink-soft">
                {payBefore}
                <strong className="text-white print:text-ink">{number}</strong>
                {payAfter}
              </p>
            </div>
          ) : null}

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
    <SentWith label={tr("Sent with")} />
    </>
  );
}

export default function PublicInvoicePage(props: PageProps<"/i/[key]">) {
  return (
    <PublicShell>
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl space-y-4">
              <Skeleton className="h-8 w-1/2" />
              <Skeleton className="h-96 w-full rounded-3xl" />
            </div>
          }
        >
          <InvoiceDocument {...props} />
        </Suspense>
    </PublicShell>
  );
}
