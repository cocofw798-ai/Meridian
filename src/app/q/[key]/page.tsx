import type { Metadata } from "next";
import { Suspense } from "react";
import { Parties } from "@/components/documents/parties";
import { RecordView } from "@/components/documents/record-view";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { PrintButton, RespondToQuote } from "@/components/quotes/respond";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { getPublicQuote } from "@/modules/quotes/queries";
import { quoteNumber } from "@/modules/quotes/status";

export const metadata: Metadata = {
  title: "Your quote",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
  openGraph: { title: "Your quote", description: "View the details and accept it in one tap.", images: ["/og.png"] },
};

function day(iso: string): string {
  return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en", { dateStyle: "long" });
}

async function QuoteDocument({ params }: { params: PageProps<"/q/[key]">["params"] }) {
  const { key } = await params;
  const q = await getPublicQuote(key);

  if (!q) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-raised">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="quote" /></span>
        <p className="mt-4 text-lg font-semibold">This quote isn&apos;t available</p>
        <p className="mt-1 text-sm text-ink-soft">The link may be old, or the business is revising it. Please contact them for an up-to-date link.</p>
      </div>
    );
  }

  const cur = q.currency_code;
  const total = formatMoney(q.total_minor, cur);
  const answered = q.status === "accepted" || q.status === "declined";

  return (
    <article className="mx-auto max-w-2xl">
      <RecordView kind="quote" publicKey={key} />
      {/* Header */}
      <header className="animate-enter px-1 text-white print:text-ink">
        <p className="text-sm text-chrome-soft print:text-ink-soft">Quote from</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{q.organization_name}</h1>
      </header>

      <div className="animate-enter-scale mt-6 overflow-hidden rounded-3xl bg-surface shadow-raised print:shadow-none" style={stagger(1)}>
        {/* Status banners */}
        {q.status === "accepted" ? (
          <div className="flex items-center gap-3 bg-brand-500 px-5 py-4 text-white sm:px-7">
            <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600">
              <Icon name="check" className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-semibold">You accepted this quote</p>
              {q.responded_at ? <p className="text-sm text-brand-50/90">{day(q.responded_at)} · Your answer has gone straight to {q.organization_name}.</p> : null}
            </div>
          </div>
        ) : q.status === "declined" ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">You declined this quote{q.responded_at ? ` on ${day(q.responded_at)}` : ""}.</div>
        ) : q.expired ? (
          <div className="bg-amber-50 px-5 py-4 text-sm text-amber-900 sm:px-7">This quote expired on {q.valid_until ? day(q.valid_until) : ""}. Please ask {q.organization_name} for a new one.</div>
        ) : null}

        <div className="px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-ink-faint">{quoteNumber(q.number)}</p>
              <h2 className="mt-0.5 text-xl font-semibold break-words">{q.title}</h2>
              <p className="mt-1 text-sm text-ink-soft">For {q.customer_name}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-soft">Total</p>
              <p className="text-3xl font-semibold tracking-tight tabular-nums">{total}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted/70 p-4 text-sm">
            <div><dt className="text-ink-soft">Date</dt><dd className="font-medium">{q.sent_at ? day(q.sent_at) : "—"}</dd></div>
            <div><dt className="text-ink-soft">Valid until</dt><dd className="font-medium">{q.valid_until ? day(q.valid_until) : "No end date"}</dd></div>
          </dl>

          <Parties organizationName={q.organization_name} business={q.business} />

          {/* Lines */}
          <ol className="mt-6 divide-y divide-line/70 border-y border-line/70">
            {q.items.map((item, i) => (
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
            <p className="flex justify-between text-ink-soft"><span>Subtotal</span><span className="tabular-nums">{formatMoney(q.subtotal_minor, cur)}</span></p>
            <p className="flex justify-between text-ink-soft"><span>Tax</span><span className="tabular-nums">{formatMoney(q.tax_minor, cur)}</span></p>
            <p className="flex justify-between border-t border-line pt-2 text-lg font-semibold"><span>Total</span><span className="tabular-nums">{total}</span></p>
          </div>

          {q.notes ? (
            <div className="mt-6 rounded-2xl border border-line/80 p-4">
              <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">Note from {q.organization_name}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{q.notes}</p>
            </div>
          ) : null}

          {q.status === "sent" && !q.expired ? (
            <div className="mt-7 print:hidden">
              <RespondToQuote publicKey={key} totalLabel={total} />
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
        <PrintButton />
        {!answered ? <span className="text-xs text-ink-faint print:hidden">Secure link · only people with this link can see it</span> : null}
      </div>
    </article>
  );
}

export default function PublicQuotePage({ params }: PageProps<"/q/[key]">) {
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
          <QuoteDocument params={params} />
        </Suspense>
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-ink-faint">
          Sent with <Logo className="text-xs" />
        </p>
      </main>
    </div>
  );
}
