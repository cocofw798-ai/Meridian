import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { InvoicePaper } from "@/components/tools/invoice-paper";
import { MustHaves, PublicFrame } from "@/components/tools/public-frame";
import { buttonClasses } from "@/components/ui/button";
import { TRADES, findTrade, tradeDraft } from "@/modules/tools/trades";

export function generateStaticParams() {
  return TRADES.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/templates/[slug]">): Promise<Metadata> {
  const trade = findTrade((await params).slug);
  if (!trade) return {};
  const title = `Free ${trade.name.toLowerCase()} invoice template`;
  return {
    title,
    description: `${trade.intro} Fill it in and download it as a PDF. Free, no sign-up.`,
    alternates: { canonical: `/templates/${trade.slug}` },
    openGraph: { title, description: trade.intro, images: ["/og.png"] },
  };
}

const FAQ = [
  { q: "Is it really free?", a: "Yes. No account, no trial and no watermark. The invoice maker runs in your browser, and what you type stays on your device." },
  { q: "How do I get a PDF on my phone?", a: "Tap Download PDF. Your phone opens its print screen: choose “Save as PDF” and save it. Then send it by email or WhatsApp like any other file." },
  { q: "Can I change the VAT rate?", a: "Yes, per line. The examples use 21%; put in the rate that applies to you, or 0 if you don't charge VAT." },
  { q: "What does Meridian add?", a: "With a free account you send invoices as a link, see when they're opened, let customers pay by scanning a QR code, and keep quotes, customers and payments in one place." },
];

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
  const sample = tradeDraft(trade, "On the day you send it", "14 days later");
  const others = TRADES.filter((t) => t.slug !== trade.slug);
  const lower = trade.name.toLowerCase();

  return (
      <main className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:pt-14">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
          <Link href="/templates" className="hover:text-ink">Invoice templates</Link> <span aria-hidden>/</span> {trade.name}
        </nav>
        <div className="mt-4 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div>
            <h1 className="text-[38px] leading-[1.05] sm:text-6xl">Free {lower} invoice template</h1>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">{trade.intro}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={`/tools/invoice-maker?t=${trade.slug}`} className={buttonClasses("signal", "md")}>
                Use this template <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
              <span className="text-sm text-ink-soft">Free, no sign-up. Download as PDF.</span>
            </div>

            <section className="mt-10">
              <h2 className="font-display text-2xl">Tips for {trade.plural}</h2>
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
            <p className="mb-3 text-xs tracking-[0.14em] text-ink-soft uppercase">Example · prices are only a guide</p>
            <InvoicePaper draft={sample} />
          </div>
        </div>

        <div className="mt-16">
          <MustHaves />
        </div>

        <section className="mt-14 max-w-3xl">
          <h2 className="font-display text-2xl">Questions</h2>
          <dl className="mt-5 divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <div key={f.q} className="py-4">
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-soft">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl">Other templates</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {others.map((t) => (
              <li key={t.slug}>
                <Link href={`/templates/${t.slug}`} className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm hover:border-ink/30">
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
  );
}
