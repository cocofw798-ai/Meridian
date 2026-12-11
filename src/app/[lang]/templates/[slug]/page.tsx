import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicFrame } from "@/components/tools/public-frame";
import { TradeTemplateView } from "@/components/tools/template-views";
import { TRADES, findTrade } from "@/modules/tools/trades";
import { TEMPLATE_LOCALES, TEMPLATE_WORDS, isTemplateLocale, localizeTrade, templateAlternates, templatePath } from "@/modules/tools/trades-i18n";

export function generateStaticParams() {
  return TEMPLATE_LOCALES.flatMap((lang) => TRADES.map((t) => ({ lang, slug: t.slug })));
}

async function resolve(params: PageProps<"/[lang]/templates/[slug]">["params"]) {
  const { lang, slug } = await params;
  const trade = findTrade(slug);
  if (!isTemplateLocale(lang) || !trade) return null;
  return { lang, trade: localizeTrade(trade, lang) };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/templates/[slug]">): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return {};
  const { lang, trade } = found;
  const w = TEMPLATE_WORDS[lang];
  const title = w.h1(trade.name, trade.plural);
  return {
    title,
    description: w.metaDescription(trade.intro),
    alternates: { canonical: templatePath(lang, trade.slug), languages: templateAlternates(trade.slug) },
    openGraph: { title, description: trade.intro, images: ["/og.png"], locale: lang },
  };
}

export default function LocalTradeTemplatePage(props: PageProps<"/[lang]/templates/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Template {...props} />
    </Suspense>
  );
}

async function Template({ params }: PageProps<"/[lang]/templates/[slug]">) {
  const found = await resolve(params);
  if (!found) notFound();
  return (
    <PublicFrame locale={found.lang}>
      <TradeTemplateView trade={found.trade} locale={found.lang} />
    </PublicFrame>
  );
}
