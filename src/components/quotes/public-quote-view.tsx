import { Parties } from "@/components/documents/parties";
import { BusinessMark } from "@/components/documents/public-shell";
import { RecordView } from "@/components/documents/record-view";
import { Icon } from "@/components/icons";
import { MessageThread } from "@/components/quotes/conversation";
import { AskForm } from "@/components/quotes/conversation-forms";
import { PrintButton, RespondToQuote } from "@/components/quotes/respond";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { PublicQuote } from "@/modules/quotes/queries";
import { quoteNumber } from "@/modules/quotes/status";


function day(iso: string): string {
  return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en", { dateStyle: "long" });
}

/** The quote as the customer sees it. */
/** `demo` leaves out view tracking, for the public example. */
export function PublicQuoteView({
  q,
  publicKey: key,
  logo = null,
  demo = false,
}: {
  q: PublicQuote;
  publicKey: string;
  logo?: string | null;
  demo?: boolean;
}) {
  const cur = q.currency_code;
  const total = formatMoney(q.total_minor, cur);
  const answered = q.status === "accepted" || q.status === "declined";

  return (
    <article className="mx-auto max-w-2xl">
      {demo ? null : <RecordView kind="quote" publicKey={key} />}
      {/* Header */}
      <header className="animate-enter flex items-center gap-3.5 px-1 text-ink">
        <BusinessMark name={q.organization_name} logo={logo} />
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">A quote from</p>
          <h1 className="truncate text-[28px] leading-tight sm:text-4xl">{q.organization_name}</h1>
        </div>
      </header>

      <div className="animate-enter-scale mt-8 overflow-hidden rounded-2xl bg-surface shadow-raised print:shadow-none" style={stagger(1)}>
        {/* Status banners */}
        {q.status === "accepted" ? (
          <div className="flex items-center gap-3 bg-brand-500 px-5 py-4 text-white sm:px-7">
            <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600">
              <Icon name="check" className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-semibold">{q.accepted_name ? `Accepted and signed by ${q.accepted_name}` : "You accepted this quote"}</p>
              {q.responded_at ? <p className="text-sm text-brand-50/90">{day(q.responded_at)} · Your answer has gone straight to {q.organization_name}.</p> : null}
            </div>
          </div>
        ) : q.status === "declined" ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">
            You declined this quote{q.responded_at ? ` on ${day(q.responded_at)}` : ""}.
            {q.decline_reason ? <span className="mt-1 block text-ink">“{q.decline_reason}”</span> : null}
          </div>
        ) : q.expired ? (
          <div className="bg-amber-50 px-5 py-4 text-sm text-amber-900 sm:px-7">This quote expired on {q.valid_until ? day(q.valid_until) : ""}. Please ask {q.organization_name} for a new one.</div>
        ) : null}

        <div className="px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-ink-faint">{quoteNumber(q.number)}</p>
              <h2 className="mt-1 font-display text-2xl leading-tight break-words">{q.title}</h2>
              <p className="mt-1 text-sm text-ink-soft">For {q.customer_name}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-soft">Total</p>
              <p className="font-display text-4xl tabular-nums">{total}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4 text-sm">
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
            <p className="flex justify-between border-t border-line pt-2 font-display text-xl"><span>Total</span><span className="tabular-nums">{total}</span></p>
          </div>

          {q.notes ? (
            <div className="mt-6 rounded-2xl border border-line p-4">
              <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">Note from {q.organization_name}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{q.notes}</p>
            </div>
          ) : null}

          {q.status === "sent" && !q.expired ? (
            <div className="mt-7 print:hidden">
              <RespondToQuote publicKey={key} totalLabel={total} customerName={q.customer_name} />
            </div>
          ) : null}
        </div>

        {/* Conversation */}
        {q.messages.length || (q.status === "sent" && !q.expired) || q.status === "accepted" ? (
          <section className="border-t border-line bg-canvas/60 px-5 py-6 sm:px-7 print:hidden" aria-label="Messages">
            <h2 className="text-[15px] font-semibold">{q.messages.length ? "Messages" : "Questions about this quote?"}</h2>
            {q.messages.length ? null : (
              <p className="mt-1 text-sm text-ink-soft">Ask {q.organization_name} here. Your message and their answer stay on this page.</p>
            )}
            <div className="mt-4">
              <MessageThread
                messages={q.messages.map((m) => ({ author: m.author, body: m.body, createdAt: m.created_at }))}
                viewer="customer"
                businessName={q.organization_name}
                customerName={q.customer_name}
              />
            </div>
            {(q.status === "sent" && !q.expired) || q.status === "accepted" ? (
              <div className={q.messages.length ? "mt-5" : "mt-1"}>
                {/* In the demo the field works; sending is stopped by the demo guard. */}
                <div data-demo-allow={demo ? "" : undefined}>
                  <AskForm publicKey={key} businessName={q.organization_name} />
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
        <PrintButton />
        {!answered ? <span className="text-xs text-ink-faint print:hidden">Secure link · only people with this link can see it</span> : null}
      </div>
    </article>
  );
}

