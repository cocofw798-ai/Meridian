import { BookingPicker } from "@/components/business-page/booking-picker";
import { BusinessMark, SentWith } from "@/components/documents/public-shell";
import { Icon } from "@/components/icons";
import { PublicInquiryForm } from "@/components/inquiry/inquiry-form";
import { intlLocale, t, translateAll, type Locale } from "@/lib/i18n/public";
import { BOOKING_TEXTS, INQUIRY_TEXTS } from "@/lib/i18n/texts";
import { formatMoney } from "@/lib/money";
import type { BookingSlots, PublicBusinessPage } from "@/modules/business-page/queries";

const pill =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors";

/** A business's public page: who they are, what they charge, and ways to reach or book them. */
export function PublicBusinessPageView({ page, booking, locale }: { page: PublicBusinessPage; booking: BookingSlots | null; locale: Locale }) {
  const tr = (text: string, vars?: Record<string, string | number>) => t(locale, text, vars);
  const L = intlLocale(locale);
  const priceOf = (s: PublicBusinessPage["services"][number]) =>
    formatMoney(Math.round((s.unit_price_minor * (10000 + s.tax_rate_bp)) / 10000), page.currency_code, { locale: L });
  const anyTax = page.services.some((s) => s.tax_rate_bp > 0);
  const phoneHref = page.phone ? `tel:${page.phone.replace(/[^0-9+]/g, "")}` : null;
  const showBooking = page.booking && booking;

  return (
    <article lang={locale} className="mx-auto max-w-2xl space-y-4">
      {!page.published ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Preview: only your team can see this page until you publish it.
        </p>
      ) : null}

      <header className="overflow-hidden rounded-3xl bg-surface shadow-paper">
        {page.brand_color ? <div aria-hidden className="h-1.5" style={{ backgroundColor: page.brand_color }} /> : null}
        <div className="p-6 sm:p-8">
          <BusinessMark name={page.name} logo={page.logo} />
          <h1 className="mt-4 text-[30px] leading-[1.08] break-words sm:text-4xl">{page.name}</h1>
          {page.headline ? <p className="mt-2 text-lg text-ink-soft break-words">{page.headline}</p> : null}
          {page.area ? (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-soft">
              <Icon name="mapPin" className="h-4 w-4" /> {page.area}
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-2">
            {showBooking ? (
              <a href="#book" className={`${pill} bg-ink text-surface hover:bg-ink/90`}>
                <Icon name="clock" className="h-4 w-4" /> {tr("Book a time")}
              </a>
            ) : null}
            {page.inquiry_key ? (
              <a href="#contact" className={`${pill} ${showBooking ? "border border-line bg-surface hover:bg-muted" : "bg-ink text-surface hover:bg-ink/90"}`}>
                <Icon name="message" className="h-4 w-4" /> {tr("Ask for a quote")}
              </a>
            ) : null}
            {phoneHref ? (
              <a href={phoneHref} className={`${pill} border border-line bg-surface hover:bg-muted`}>
                <Icon name="phone" className="h-4 w-4" /> {tr("Call")}
              </a>
            ) : null}
          </div>
        </div>
      </header>

      {page.about ? (
        <section className="rounded-3xl bg-surface p-6 shadow-paper sm:p-8">
          <h2 className="text-xl">{tr("About")}</h2>
          <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{page.about}</p>
        </section>
      ) : null}

      {page.services.length ? (
        <section className="rounded-3xl bg-surface p-6 shadow-paper sm:p-8">
          <h2 className="text-xl">{tr("Services and prices")}</h2>
          <ul className="mt-3 divide-y divide-line">
            {page.services.map((s) => (
              <li key={s.name} className="flex items-baseline justify-between gap-4 py-3">
                <span className="min-w-0 break-words">{s.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{priceOf(s)}</span>
              </li>
            ))}
          </ul>
          {anyTax ? <p className="mt-2 text-xs text-ink-faint">{tr("Prices include VAT.")}</p> : null}
        </section>
      ) : null}

      {showBooking ? (
        <section id="book" className="scroll-mt-6 rounded-3xl bg-surface p-6 shadow-paper sm:p-8">
          <h2 className="text-xl">{tr("Book a time")}</h2>
          <p className="mt-1 mb-5 text-sm text-ink-soft">
            {booking.note ? `${booking.note} ` : ""}
            {tr("Times are in the {zone} time zone.", { zone: booking.timezone.replace(/_/g, " ") })}
          </p>
          <BookingPicker slug={page.slug} slots={booking.slots} timeZone={booking.timezone} locale={L} lang={locale} texts={translateAll(locale, BOOKING_TEXTS)} />
        </section>
      ) : null}

      {page.inquiry_key || page.phone || page.email || page.address ? (
        <section id="contact" className="scroll-mt-6 rounded-3xl bg-surface p-6 shadow-paper sm:p-8">
          <h2 className="text-xl">{tr("Get in touch")}</h2>
          {page.phone || page.email || page.address ? (
            <ul className="mt-3 space-y-2 text-sm">
              {page.phone && phoneHref ? (
                <li><a href={phoneHref} className="inline-flex min-h-11 items-center gap-2 text-brand-700"><Icon name="phone" className="h-4 w-4" />{page.phone}</a></li>
              ) : null}
              {page.email ? (
                <li><a href={`mailto:${page.email}`} className="inline-flex min-h-11 items-center gap-2 break-all text-brand-700"><Icon name="mail" className="h-4 w-4 shrink-0" />{page.email}</a></li>
              ) : null}
              {page.address ? (
                <li className="flex items-start gap-2 text-ink-soft"><Icon name="mapPin" className="mt-0.5 h-4 w-4 shrink-0" /><span className="whitespace-pre-line break-words">{page.address}</span></li>
              ) : null}
            </ul>
          ) : null}
          {page.inquiry_key ? (
            <div className="mt-5">
              <p className="mb-4 text-sm text-ink-soft">{tr("Send a message and they'll get back to you.")}</p>
              <PublicInquiryForm publicKey={page.inquiry_key} lang={locale} texts={translateAll(locale, INQUIRY_TEXTS)} />
            </div>
          ) : null}
        </section>
      ) : null}

      {page.review_link ? (
        <section className="flex flex-col items-start gap-3 rounded-3xl bg-surface p-6 shadow-paper sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <p className="font-medium">{tr("Worked with {business}?", { business: page.name })}</p>
          <a href={page.review_link} target="_blank" rel="noopener noreferrer nofollow" className={`${pill} border border-line bg-surface hover:bg-muted`}>
            <Icon name="sparkles" className="h-4 w-4" /> {tr("Leave a review")}
          </a>
        </section>
      ) : null}

      {page.sent_with ? <SentWith label={tr("Made with")} /> : null}
    </article>
  );
}
