import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicInvoiceView } from "@/components/invoices/public-invoice-view";
import { DEMO_INVOICE_KEY, demoInvoice } from "@/lib/demo/invoice-data";
import { pickLocale } from "@/lib/i18n/public";

async function Invoice({ searchParams }: { searchParams: PageProps<"/dev/invoice">["searchParams"] }) {
  await connection();
  const { lang, brand } = await searchParams;
  const locale = pickLocale(null, Array.isArray(lang) ? lang[0] : lang);
  // ?brand=1 shows a Pro invoice: brand colour and pay-online button.
  return (
    <PublicInvoiceView
      inv={demoInvoice()}
      publicKey={DEMO_INVOICE_KEY}
      locale={locale}
      demo
      brandColor={brand ? "#0ea5e9" : null}
      paymentLink={brand ? "https://buy.stripe.com/test_example" : null}
    />
  );
}

/** Local design preview of the customer's invoice page. Never available in production. */
export default function InvoicePreview({ searchParams }: PageProps<"/dev/invoice">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PublicShell>
      <Suspense>
        <Invoice searchParams={searchParams} />
      </Suspense>
      <SentWith />
    </PublicShell>
  );
}
