import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { PublicShell } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";
import { DEMO_QUOTE_KEY, demoQuote } from "@/lib/demo/quote-data";

export const metadata: Metadata = {
  title: "Example quote",
  description:
    "What your customer sees when you send a quote with Meridian: clear prices, one tap to accept.",
};

async function Quote() {
  await connection();
  return <PublicQuoteView publicKey={DEMO_QUOTE_KEY} q={demoQuote()} demo />;
}

/** An example of the page a customer opens, with the buttons switched off. */
export default function DemoQuotePage() {
  return (
    <DemoGuard>
      <DemoBar current="quote" />
      <PublicShell>
        <Suspense>
          <Quote />
        </Suspense>
      </PublicShell>
    </DemoGuard>
  );
}
