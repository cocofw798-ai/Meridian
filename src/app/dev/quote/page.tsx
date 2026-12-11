import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";
import { isLocale } from "@/lib/i18n/public";
import { DEMO_QUOTE_KEY, demoQuote, demoQuoteWithOptions } from "@/lib/demo/quote-data";

async function Quote({ searchParams }: { searchParams: PageProps<"/dev/quote">["searchParams"] }) {
  await connection();
  const { options, accepted, lang } = await searchParams;
  let q = options ? demoQuoteWithOptions() : demoQuote();
  if (accepted) {
    q = {
      ...q,
      status: "accepted",
      accepted_name: "Lisa de Vries",
      responded_at: new Date().toISOString(),
      chosen_package: q.package_names ? 3 : null,
      chosen_extras: q.items.filter((i) => i.optional).slice(0, 1).map((i) => i.id as string),
    };
  }
  return <PublicQuoteView publicKey={DEMO_QUOTE_KEY} q={q} demo locale={isLocale(lang) ? lang : "en"} depositPercent={options ? 30 : null} />;
}

/** Local design preview of the customer's quote page (?options=1, ?accepted=1, ?lang=nl). Never available in production. */
export default function QuotePreview({ searchParams }: PageProps<"/dev/quote">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PublicShell>
      <Suspense>
        <Quote searchParams={searchParams} />
      </Suspense>
      <SentWith />
    </PublicShell>
  );
}
