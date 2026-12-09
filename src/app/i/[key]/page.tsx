import type { Metadata } from "next";
import { Suspense } from "react";
import { Parties } from "@/components/documents/parties";
import { RecordView } from "@/components/documents/record-view";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { PrintButton } from "@/components/quotes/respond";
import { CopyButton } from "@/components/ui/copy-button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { getPublicInvoice } from "@/modules/invoices/queries";
import { invoiceNumber } from "@/modules/invoices/status";

export const metadata: Metadata = {
  title: "Your invoice",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
  openGraph: { title: "Your invoice", description: "View the invoice and how to pay.", images: ["/og.png"] },
};

function day(iso: string): string {
  return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en", { dateStyle: "long" });
}

async function InvoiceDocument({ params }: { params: PageProps<"/i/[key]">["params"] }) {
  const { key } = await params;
  const inv = await getPublicInvoice(key);

  if (!inv) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-raised">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="receipt" /></span>
        <p className="mt-4 text-lg font-semibold">This invoice isn&apos;t available</p>
        <p className="mt-1 text-sm text-ink-soft">The link may be old, or the business is revising it. Please contact them for an up-to-date link.</p>
      </div>
    );
  }

  const cur = inv.currency_code;
  const total = formatMoney(inv.total_minor, cur);
  const number = invoiceNumber(inv.number);

  return (
    <article className="mx-auto max-w-2xl">
      <RecordView kind="invoice" publicKey={key} />
      <header className="animate-enter px-1 text-white print:text-ink">
        <p className="text-sm text-chrome-soft print:text-ink-soft">Invoice from</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{inv.organization_name}</h1>
      </header>

      <div className="animate-enter-scale mt-6 overflow-hidden rounded-3xl bg-surface shadow-raised print:shadow-none" style={stagger(1)}>
        {inv.status === "paid" ? (
          <div className="flex items-center gap-3 bg-brand-500 px-5 py-4 text-white sm:px-7">
            <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600">
              <Icon name="check" className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-semibold">Paid, thank you!</p>
              {inv.paid_at ? <p className="text-sm text-brand-50/90">{day(inv.paid_at)}</p> : null}
            </div>
          </div>
        ) : inv.status === "void" ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">This invoice has been cancelled. Nothing is due.</div>
        ) : inv.overdue ? (
          <div className="bg-red-50 px-5 py-4 text-sm text-red-900 sm:px-7">This invoice was due on {inv.due_date ? day(inv.due_date) : ""}.</div>
        ) : null}

        <div className="px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-ink-faint">{number}</p>
              <h2 className="mt-0.5 text-xl font-semibold break-words">{inv.title}</h2>
              <p className="mt-1 text-sm text-ink-soft">For {inv.customer_name}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-soft">{inv.status === "sent" ? "Amount due" : "Total"}</p>
              <p className={`text-3xl font-semibold tracking-tight tabular-nums ${inv.status === "void" ? "text-ink-faint line-through" : ""}`}>{total}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted/70 p-4 text-sm">
            <div><dt className="text-ink-soft">Invoice date</dt><dd className="font-medium">{inv.issue_date ? day(inv.issue_date) : "—"}</dd></div>
            <div><dt className="text-ink-soft">Due date</dt><dd className="font-medium">{inv.due_date ? day(inv.due_date) : "—"}</dd></div>
          </dl>

          <Parties organizationName={inv.organization_name} business={inv.business} customer={{ name: inv.customer_name, address: inv.customer_address }} />

          <ol className="mt-6 divide-y divide-line/70 border-y border-line/70">
            {inv.items.map((item, i) => (
              <li key={i} className="animate-enter flex items-start gap-3 py-3.5" style={stagger(i + 2)}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{item.description}</p>
                  <p className="mt-0.5 text-sm text-ink-soft tabular-nums">
                    {formatQuantity(item.quantity)} × {formatMoney(item.unit_price_minor, cur)}
                    {item.tax_rate_bp ? ` · ${formatPercent(item.tax_rate_bp)} tax` : ""}
                  </p>
                </div>
                <span className="font-medium tabular-nums">{formatMoney(item.subtotal_minor, cur)}</span>
              </li>
            ))}
          </ol>

          <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-sm">
            <p className="flex justify-between text-ink-soft"><span>Subtotal</span><span className="tabular-nums">{formatMoney(inv.subtotal_minor, cur)}</span></p>
            <p className="flex justify-between text-ink-soft"><span>Tax</span><span className="tabular-nums">{formatMoney(inv.tax_minor, cur)}</span></p>
            <p className="flex justify-between border-t border-line pt-2 text-lg font-semibold"><span>Total</span><span className="tabular-nums">{total}</span></p>
          </div>

          {inv.status === "sent" && inv.payment_details ? (
            <div className="mt-7 rounded-2xl bg-chrome p-5 text-white print:bg-white print:text-ink print:ring-1 print:ring-line">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase print:text-ink-soft">How to pay</p>
                <CopyButton value={inv.payment_details} />
              </div>
              <p className="mt-2 font-mono text-[15px] leading-relaxed whitespace-pre-wrap break-words">{inv.payment_details}</p>
              <p className="mt-3 text-sm text-chrome-soft print:text-ink-soft">Please mention <strong className="text-white print:text-ink">{number}</strong> with your payment.</p>
            </div>
          ) : null}

          {inv.notes ? (
            <div className="mt-6 rounded-2xl border border-line/80 p-4">
              <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">Note from {inv.organization_name}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{inv.notes}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
        <PrintButton />
        <span className="text-xs text-ink-faint print:hidden">Secure link · only people with this link can see it</span>
      </div>
    </article>
  );
}

export default function PublicInvoicePage({ params }: PageProps<"/i/[key]">) {
  return (
    <div className="min-h-dvh">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-64 overflow-hidden bg-chrome print:hidden">
        <div className="bg-grid absolute inset-0" />
        <div className="animate-drift absolute -top-24 right-[-10%] h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
      </div>
      <main className="px-4 pt-10 pb-12">
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl space-y-4">
              <Skeleton className="h-8 w-1/2 bg-white/10" />
              <Skeleton className="h-96 w-full rounded-3xl" />
            </div>
          }
        >
          <InvoiceDocument params={params} />
        </Suspense>
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-ink-faint">
          Sent with <Logo className="text-xs" />
        </p>
      </main>
    </div>
  );
}
