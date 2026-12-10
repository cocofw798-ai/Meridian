import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicInvoiceView } from "@/components/invoices/public-invoice-view";
import { DEMO_INVOICE_KEY, demoInvoice } from "@/lib/demo/invoice-data";
import { pickLocale, t } from "@/lib/i18n/public";

export const metadata: Metadata = {
  title: "Example invoice",
  description: "What your customer sees when you send an invoice with Meridian: clear amounts, how to pay, a code to scan.",
};

/** English unless the link asks for another language (?lang=nl), to show how customers see it. */
async function Invoice({ searchParams }: { searchParams: PageProps<"/demo/invoice">["searchParams"] }) {
  await connection();
  const { lang } = await searchParams;
  const locale = pickLocale(null, Array.isArray(lang) ? lang[0] : lang);
  return (
    <>
      <PublicInvoiceView inv={demoInvoice()} publicKey={DEMO_INVOICE_KEY} locale={locale} demo />
      <SentWith label={t(locale, "Sent with")} />
    </>
  );
}

/** An example of the invoice page a customer opens. The IBAN in it belongs to no bank. */
export default function DemoInvoicePage({ searchParams }: PageProps<"/demo/invoice">) {
  return (
    <DemoGuard>
      <DemoBar current="invoice" />
      <PublicShell>
        <Suspense>
          <Invoice searchParams={searchParams} />
        </Suspense>
      </PublicShell>
    </DemoGuard>
  );
}
