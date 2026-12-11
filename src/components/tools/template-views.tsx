import Link from "next/link";
import { Icon } from "@/components/icons";
import { InvoicePaper } from "@/components/tools/invoice-paper";
import { INVOICE_MUST_HAVES } from "@/components/tools/public-frame";
import { UseTemplateLink } from "@/components/tools/use-template-link";
import { buttonClasses } from "@/components/ui/button";
import { TRADES, tradeDraft, type Trade } from "@/modules/tools/trades";
import {
  TEMPLATE_LOCALES,
  TEMPLATE_WORDS,
  localTradeDraft,
  localTrades,
  templatePath,
  type AnyTemplateLocale,
} from "@/modules/tools/trades-i18n";

/** The invoice templates in one language: the list and one trade's page. */

function trades(locale: AnyTemplateLocale): Trade[] {
  return locale === "en" ? TRADES : localTrades(locale);
}

function MustHaves({ locale }: { locale: AnyTemplateLocale }) {
  const w = TEMPLATE_WORDS[locale];
  const items = locale === "en" ? INVOICE_MUST_HAVES : w.must;
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <h2 className="font-display text-2xl leading-tight">{w.mustTitle}</h2>
      <p className="mt-2 text-sm text-ink-soft">{w.mustBody}</p>
      <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-[15px] leading-snug">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
              <svg viewBox="0 0 24 24" aria-hidden className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>
            </span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Also in Nederlands · Deutsch · …", linking the same page in the other languages. */
function OtherLanguages({ locale, slug }: { locale: AnyTemplateLocale; slug?: string }) {
  const all: AnyTemplateLocale[] = ["en", ...TEMPLATE_LOCALES];
  const others = all.filter((l) => l !== locale);
  return (
    <p className="text-sm text-ink-soft">
      {TEMPLATE_WORDS[locale].otherLanguages}{" "}
      {others.map((l, i) => (
        <span key={l}>
          {i ? " · " : ""}
          <Link href={templatePath(l, slug)} hrefLang={l} className="font-medium text-ink underline decoration-ink/20 underline-offset-2 hover:decoration-ink">
            {TEMPLATE_WORDS[l].langName}
          </Link>
        </span>
      ))}
    </p>
  );
}

export function TemplateList({ locale }: { locale: AnyTemplateLocale }) {
  const w = TEMPLATE_WORDS[locale];
  return (
    <main lang={locale} className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:pt-14">
      <div className="max-w-2xl">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">{w.listEyebrow}</p>
        <h1 className="mt-3 text-[40px] leading-[1.04] sm:text-6xl">{w.listTitle}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">{w.listBody}</p>
        <Link href="/tools/invoice-maker" className={buttonClasses("signal", "md", "mt-6")}>
          {w.blank} <Icon name="arrowRight" className="h-4 w-4" />
        </Link>
        <div className="mt-4">
          <OtherLanguages locale={locale} />
        </div>
      </div>

      <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {trades(locale).map((t) => (
          <li key={t.slug}>
            <Link href={templatePath(locale, t.slug)} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-ink/25">
              <span className="flex items-center justify-between gap-3">
                <span className="font-display text-xl">{t.name}</span>
                <Icon name="arrowRight" className="h-4 w-4 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
              </span>
              <span className="mt-2 text-sm text-ink-soft">{t.intro}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-14">
        <MustHaves locale={locale} />
      </div>
    </main>
  );
}

export function TradeTemplateView({ trade, locale }: { trade: Trade; locale: AnyTemplateLocale }) {
  const w = TEMPLATE_WORDS[locale];
  const sample = locale === "en" ? tradeDraft(trade, w.issue, w.due) : localTradeDraft(trade, locale, w.issue, w.due);
  const others = trades(locale).filter((t) => t.slug !== trade.slug);
  const useLabel = (
    <>
      {w.use} <Icon name="arrowRight" className="h-4 w-4" />
    </>
  );

  return (
    <main lang={locale} className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:pt-14">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href={templatePath(locale)} className="hover:text-ink">{w.breadcrumb}</Link> <span aria-hidden>/</span> {trade.name}
      </nav>
      <div className="mt-4 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div>
          <h1 className="text-[38px] leading-[1.05] sm:text-6xl">{w.h1(trade.name, trade.plural)}</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">{trade.intro}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {locale === "en" ? (
              <Link href={`/tools/invoice-maker?t=${trade.slug}`} className={buttonClasses("signal", "md")}>
                {useLabel}
              </Link>
            ) : (
              <UseTemplateLink draft={sample} className={buttonClasses("signal", "md")}>
                {useLabel}
              </UseTemplateLink>
            )}
            <span className="text-sm text-ink-soft">{w.useNote}</span>
          </div>
          <div className="mt-4">
            <OtherLanguages locale={locale} slug={trade.slug} />
          </div>

          <section className="mt-10">
            <h2 className="font-display text-2xl">{w.tipsFor(trade.plural)}</h2>
            <ul className="mt-4 space-y-4">
              {trade.tips.map((tip, i) => (
                <li key={i} className="grid grid-cols-[2rem_1fr] gap-2 text-[15px] leading-relaxed">
                  <span className="font-mono text-sm text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div>
          <p className="mb-3 text-xs tracking-[0.14em] text-ink-soft uppercase">{w.exampleNote}</p>
          <InvoicePaper draft={sample} />
        </div>
      </div>

      <div className="mt-16">
        <MustHaves locale={locale} />
      </div>

      <section className="mt-14 max-w-3xl">
        <h2 className="font-display text-2xl">{w.questions}</h2>
        <dl className="mt-5 divide-y divide-line border-y border-line">
          {w.faq.map((f) => (
            <div key={f.q} className="py-4">
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-[15px] leading-relaxed text-ink-soft">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl">{w.others}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {others.map((t) => (
            <li key={t.slug}>
              <Link href={templatePath(locale, t.slug)} className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm hover:border-ink/30">
                {t.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
