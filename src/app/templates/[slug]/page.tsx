import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicFrame } from "@/components/tools/public-frame";
import { TradeTemplateView } from "@/components/tools/template-views";
import { TRADES, findTrade } from "@/modules/tools/trades";
import { TEMPLATE_WORDS, templateAlternates } from "@/modules/tools/trades-i18n";

export function generateStaticParams() {
  return TRADES.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/templates/[slug]">): Promise<Metadata> {
  const trade = findTrade((await params).slug);
  if (!trade) return {};
  const w = TEMPLATE_WORDS.en;
  const title = w.h1(trade.name, trade.plural);
  return {
    title,
    description: w.metaDescription(trade.intro),
    alternates: { canonical: `/templates/${trade.slug}`, languages: templateAlternates(trade.slug) },
    openGraph: { title, description: trade.intro, images: ["/og.png"] },
  };
}

export default function TradeTemplatePage(props: PageProps<"/templates/[slug]">) {
  return (
    <PublicFrame>
      <Suspense fallback={<div className="min-h-dvh" />}>
        <TradeTemplate {...props} />
      </Suspense>
    </PublicFrame>
  );
}

async function TradeTemplate({ params }: PageProps<"/templates/[slug]">) {
  const trade = findTrade((await params).slug);
  if (!trade) notFound();
  return <TradeTemplateView trade={trade} locale="en" />;
}
