import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";
import { DEMO_QUOTE_KEY, demoQuote } from "@/lib/demo/quote-data";
import { pickLocale, t } from "@/lib/i18n/public";

export const metadata: Metadata = {
  title: "Example quote",
  description:
    "What your customer sees when you send a quote with Meridian: clear prices, one tap to accept.",
};

/** English unless the link asks for another language (?lang=nl), to show how customers see it. */
async function Quote({ searchParams }: { searchParams: PageProps<"/demo/quote">["searchParams"] }) {
  await connection();
  const { lang } = await searchParams;
  const locale = pickLocale(null, Array.isArray(lang) ? lang[0] : lang);
  return (
    <>
      <PublicQuoteView publicKey={DEMO_QUOTE_KEY} q={demoQuote()} demo locale={locale} />
      <SentWith label={t(locale, "Sent with")} />
    </>
  );
}

/** An example of the page a customer opens, with the buttons switched off. */
export default function DemoQuotePage({ searchParams }: PageProps<"/demo/quote">) {
  return (
    <DemoGuard>
      <DemoBar current="quote" />
      <PublicShell>
        <Suspense>
          <Quote searchParams={searchParams} />
        </Suspense>
      </PublicShell>
    </DemoGuard>
  );
}
