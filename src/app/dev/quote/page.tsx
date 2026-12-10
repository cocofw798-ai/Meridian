import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";
import { DEMO_QUOTE_KEY, demoQuote } from "@/lib/demo/quote-data";

async function Quote() {
  await connection();
  return <PublicQuoteView publicKey={DEMO_QUOTE_KEY} q={demoQuote()} />;
}

/** Local design preview of the customer's quote page. Never available in production. */
export default function QuotePreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PublicShell>
      <Suspense>
        <Quote />
      </Suspense>
      <SentWith />
    </PublicShell>
  );
}
