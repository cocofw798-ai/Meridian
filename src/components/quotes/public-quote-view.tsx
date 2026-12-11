import { Parties } from "@/components/documents/parties";
import { PublicPhotos } from "@/components/photos/public-photos";
import type { DocumentPhoto } from "@/modules/photos/queries";
import { BusinessMark } from "@/components/documents/public-shell";
import { RecordView } from "@/components/documents/record-view";
import { Icon } from "@/components/icons";
import { MessageThread } from "@/components/quotes/conversation";
import { AskForm } from "@/components/quotes/conversation-forms";
import { QuoteChooser, type ChooserLine } from "@/components/quotes/quote-chooser";
import { PrintButton, RespondToQuote } from "@/components/quotes/respond";
import { intlLocale, longDate, t, translateAll, type Locale } from "@/lib/i18n/public";
import { ASK_TEXTS, CHOICE_TEXTS, RESPOND_TEXTS } from "@/lib/i18n/texts";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { totalsFor } from "@/modules/quotes/options";
import type { PublicQuote } from "@/modules/quotes/queries";
import { quoteNumber } from "@/modules/quotes/status";

/**
 * The quote as the customer sees it, in their language (`locale`).
 * `demo` leaves out view tracking, for the public example.
 */
export function PublicQuoteView({
  q,
  publicKey: key,
  logo = null,
  demo = false,
  locale = "en",
  brandColor = null,
  depositPercent = null,
  photos = [],
}: {
  q: PublicQuote;
  publicKey: string;
  logo?: string | null;
  demo?: boolean;
  locale?: Locale;
  /** Pro: the business's colour. */
  brandColor?: string | null;
  /** Share asked for upfront, 1–99. */
  depositPercent?: number | null;
  /** The business's photos, shown under the lines. */
  photos?: DocumentPhoto[];
}) {
  const L = intlLocale(locale);
  const tr = (text: string, vars?: Record<string, string | number>) => t(locale, text, vars);
  const day = (iso: string) => longDate(iso, locale);
  const money = (minor: number) => formatMoney(minor, q.currency_code, { locale: L });
  const total = money(q.total_minor);
  const answered = q.status === "accepted" || q.status === "declined";
  const open = q.status === "sent" && !q.expired;

  // Options or extras: the customer chooses, and the total follows.
  const chooserLines: ChooserLine[] | null =
    (q.package_names || q.items.some((i) => i.optional)) && q.items.every((i) => i.id)
      ? q.items.map((i) => ({
          id: i.id as string,
          description: i.description,
          quantity: i.quantity,
          unitPriceMinor: i.unit_price_minor,
          taxRateBp: i.tax_rate_bp,
          subtotalMinor: i.subtotal_minor,
          taxMinor: i.tax_minor ?? Math.round((i.subtotal_minor * i.tax_rate_bp) / 10000),
          package: i.package,
          optional: i.optional,
        }))
      : null;
  const names = q.package_names;
  const fromTotal =
    chooserLines && names && open ? Math.min(...names.map((_, i) => totalsFor(chooserLines, names, i + 1).totalMinor)) : null;

  return (
    <article lang={locale} className="mx-auto max-w-2xl">
      {demo ? null : <RecordView kind="quote" publicKey={key} />}
      {/* Header */}
      <header className="animate-enter flex items-center gap-3.5 px-1 text-ink">
        <BusinessMark name={q.organization_name} logo={logo} />
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">{tr("A quote from")}</p>
          <h1 className="truncate text-[28px] leading-tight sm:text-4xl">{q.organization_name}</h1>
        </div>
      </header>

      <div className="animate-enter-scale mt-8 overflow-hidden rounded-2xl bg-surface shadow-paper print:mt-5 print:overflow-visible print:shadow-none" style={stagger(1)}>
        {brandColor ? <div aria-hidden className="h-1.5 print:h-1" style={{ backgroundColor: brandColor }} /> : null}
        {/* Status banners */}
        {q.status === "accepted" ? (
          <div className="flex items-center gap-3 bg-brand-500 px-5 py-4 text-white sm:px-7">
            <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand-600">
              <Icon name="check" className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-semibold">{q.accepted_name ? tr("Accepted and signed by {name}", { name: q.accepted_name }) : tr("You accepted this quote")}</p>
              {q.responded_at ? <p className="text-sm text-brand-50/90">{tr("{date} · Your answer has gone straight to {business}.", { date: day(q.responded_at), business: q.organization_name })}</p> : null}
            </div>
          </div>
        ) : q.status === "declined" ? (
          <div className="bg-muted px-5 py-4 text-sm text-ink-soft sm:px-7">
            {q.responded_at ? tr("You declined this quote on {date}.", { date: day(q.responded_at) }) : tr("You declined this quote.")}
            {q.decline_reason ? <span className="mt-1 block text-ink">“{q.decline_reason}”</span> : null}
          </div>
        ) : q.expired ? (
          <div className="bg-amber-50 px-5 py-4 text-sm text-amber-900 sm:px-7">
            {tr("This quote expired on {date}. Please ask {business} for a new one.", { date: q.valid_until ? day(q.valid_until) : "", business: q.organization_name })}
          </div>
        ) : null}

        <div className="px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-ink-faint">{quoteNumber(q.number)}</p>
              <h2 className="mt-1 font-display text-2xl leading-tight break-words">{q.title}</h2>
              <p className="mt-1 text-sm text-ink-soft">{tr("For {name}", { name: q.customer_name })}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-soft">{fromTotal !== null ? tr("Starting at") : tr("Total")}</p>
              <p className="font-display text-4xl tabular-nums">{fromTotal !== null ? money(fromTotal) : total}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4 text-sm">
            <div><dt className="text-ink-soft">{tr("Date")}</dt><dd className="font-medium">{q.sent_at ? day(q.sent_at) : "—"}</dd></div>
            <div><dt className="text-ink-soft">{tr("Valid until")}</dt><dd className="font-medium">{q.valid_until ? day(q.valid_until) : tr("No end date")}</dd></div>
          </dl>

          <Parties organizationName={q.organization_name} business={q.business} locale={locale} />

          {chooserLines ? (
            <QuoteChooser
              lines={chooserLines}
              names={names}
              recommended={q.recommended_package}
              chosen={q.chosen_package}
              chosenExtras={q.chosen_extras}
              currency={q.currency_code}
              locale={L}
              depositPercent={depositPercent}
              texts={translateAll(locale, CHOICE_TEXTS)}
              answer={
                open
                  ? { publicKey: key, customerName: q.customer_name, lang: locale, texts: translateAll(locale, RESPOND_TEXTS) }
                  : undefined
              }
            />
          ) : (
            <>
              {/* Lines */}
              <ol className="mt-6 divide-y divide-line/70 border-y border-line/70">
                {q.items.map((item, i) => (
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
                <p className="flex justify-between text-ink-soft"><span>{tr("Subtotal")}</span><span className="tabular-nums">{money(q.subtotal_minor)}</span></p>
                <p className="flex justify-between text-ink-soft"><span>{tr("Tax")}</span><span className="tabular-nums">{money(q.tax_minor)}</span></p>
                <p className="flex justify-between border-t border-line pt-2 font-display text-xl"><span>{tr("Total")}</span><span className="tabular-nums">{total}</span></p>
                {depositPercent ? (
                  <p className="flex justify-between font-medium">
                    <span>{tr("Deposit to start ({percent})", { percent: formatPercent(depositPercent * 100, L) })}</span>
                    <span className="tabular-nums">{money(Math.round((q.total_minor * depositPercent) / 100))}</span>
                  </p>
                ) : null}
              </div>
            </>
          )}

          <PublicPhotos publicKey={key} photos={photos} title={tr("Photos")} />

          {q.notes ? (
            <div className="mt-6 rounded-2xl border border-line p-4 break-inside-avoid">
              <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">{tr("Note from {business}", { business: q.organization_name })}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{q.notes}</p>
            </div>
          ) : null}

          {open && !chooserLines ? (
            <div className="mt-7 print:hidden">
              <RespondToQuote
                publicKey={key}
                totalLabel={total}
                customerName={q.customer_name}
                lang={locale}
                texts={translateAll(locale, RESPOND_TEXTS)}
              />
            </div>
          ) : null}
        </div>

        {/* Conversation */}
        {q.messages.length || (q.status === "sent" && !q.expired) || q.status === "accepted" ? (
          <section className="border-t border-line bg-canvas/60 px-5 py-6 sm:px-7 print:hidden" aria-label={tr("Messages")}>
            <h2 className="text-[15px] font-semibold">{q.messages.length ? tr("Messages") : tr("Questions about this quote?")}</h2>
            {q.messages.length ? null : (
              <p className="mt-1 text-sm text-ink-soft">
                {tr("Ask {business} here. Your message and their answer stay on this page.", { business: q.organization_name })}
              </p>
            )}
            <div className="mt-4">
              <MessageThread
                messages={q.messages.map((m) => ({ author: m.author, body: m.body, createdAt: m.created_at }))}
                viewer="customer"
                businessName={q.organization_name}
                customerName={q.customer_name}
                locale={L}
                youLabel={tr("You")}
              />
            </div>
            {(q.status === "sent" && !q.expired) || q.status === "accepted" ? (
              <div className={q.messages.length ? "mt-5" : "mt-1"}>
                {/* In the demo the field works; sending is stopped by the demo guard. */}
                <div data-demo-allow={demo ? "" : undefined}>
                  <AskForm publicKey={key} businessName={q.organization_name} lang={locale} texts={translateAll(locale, ASK_TEXTS)} />
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
        <PrintButton label={tr("Print or save as PDF")} />
        {!answered ? <span className="text-xs text-ink-faint print:hidden">{tr("Secure link · only people with this link can see it")}</span> : null}
      </div>
    </article>
  );
}

