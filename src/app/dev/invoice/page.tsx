import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicInvoiceView } from "@/components/invoices/public-invoice-view";
import { DEMO_INVOICE_KEY, demoInvoice } from "@/lib/demo/invoice-data";
import { pickLocale } from "@/lib/i18n/public";

async function Invoice({ searchParams }: { searchParams: PageProps<"/dev/invoice">["searchParams"] }) {
  await connection();
  const { lang, brand, paid } = await searchParams;
  const locale = pickLocale(null, Array.isArray(lang) ? lang[0] : lang);
  // ?brand=1 shows a Pro invoice: brand colour and pay-online button.
  // ?paid=deposit asks for a 30% deposit; ?paid=part adds a part payment;
  // ?paid=credit shows a credit note.
  const demo = demoInvoice();
  const inv = paid === "credit" ? { ...demo, number: 8, title: "Credit note for INV-0007: Bathroom renovation", status: "issued" as const } : demo;
  const third = Math.round(inv.total_minor * 0.3);
  const balance =
    paid === "deposit"
      ? { deposit_percent: 30, paid_minor: 0, credited_minor: 0, credit_for: null, payments: [] }
      : paid === "part"
        ? { deposit_percent: 30, paid_minor: third, credited_minor: 0, credit_for: null, payments: [{ paid_on: "2026-12-02", amount_minor: third }] }
        : paid === "credit"
          ? { deposit_percent: null, paid_minor: 0, credited_minor: 0, credit_for: 7, payments: [] }
          : null;
  return (
    <PublicInvoiceView
      inv={inv}
      balance={balance}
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
