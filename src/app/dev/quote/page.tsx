import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";
import { isLocale } from "@/lib/i18n/public";
import { totalsFor } from "@/modules/quotes/options";
import { DEMO_QUOTE_KEY, demoQuote, demoQuoteWithOptions } from "@/lib/demo/quote-data";

async function Quote({ searchParams }: { searchParams: PageProps<"/dev/quote">["searchParams"] }) {
  await connection();
  const { options, accepted, lang } = await searchParams;
  let q = options ? demoQuoteWithOptions() : demoQuote();
  if (accepted) {
    const chosenPackage = q.package_names ? 2 : null;
    const chosenExtras = q.items.filter((i) => i.optional).slice(0, 1).map((i) => i.id as string);
    // As the database does on accepting: the totals follow the choice.
    const t = totalsFor(
      q.items.map((i) => ({ id: i.id, package: i.package, optional: i.optional, subtotalMinor: i.subtotal_minor, taxMinor: i.tax_minor ?? Math.round((i.subtotal_minor * i.tax_rate_bp) / 10000) })),
      q.package_names,
      chosenPackage ?? 1,
      new Set(chosenExtras),
    );
    q = {
      ...q,
      status: "accepted",
      accepted_name: "Lisa de Vries",
      responded_at: new Date().toISOString(),
      chosen_package: chosenPackage,
      chosen_extras: chosenExtras,
      subtotal_minor: t.subtotalMinor,
      tax_minor: t.taxMinor,
      total_minor: t.totalMinor,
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
