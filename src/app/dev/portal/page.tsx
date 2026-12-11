import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContactImport } from "@/components/contacts/contact-import";
import { PublicShell } from "@/components/documents/public-shell";
import { CustomerPortalView } from "@/components/portal/customer-portal-view";
import { pickLocale } from "@/lib/i18n/public";

const KEY = "0123456789abcdef0123456789abcdef";

async function Preview({ searchParams }: { searchParams: Promise<{ lang?: string; import?: string }> }) {
  await connection();
  const sp = await searchParams;
  if (sp.import === "1") return <div className="mx-auto max-w-2xl rounded-3xl bg-surface p-6"><ContactImport orgId="00000000-0000-4000-8000-000000000000" /></div>;
  return (
    <CustomerPortalView
      locale={pickLocale(null, sp.lang)}
      portal={{
        business: "Bakker Installatie",
        logo: null,
        brand_color: "#0f766e",
        sent_with: true,
        customer: "Anna de Vries",
        quotes: [
          { number: 41, title: "New bathroom", status: "accepted", total_minor: 485000, currency_code: "EUR", public_key: KEY.slice(0, 31) + "1", valid_until: null, date: "2026-11-20T10:00:00Z" },
          { number: 44, title: "Garden tap", status: "sent", total_minor: 18500, currency_code: "EUR", public_key: KEY.slice(0, 31) + "2", valid_until: "2026-12-30", date: "2026-12-08T10:00:00Z" },
        ],
        invoices: [
          { number: 18, title: "New bathroom, deposit", status: "paid", total_minor: 145500, currency_code: "EUR", public_key: KEY.slice(0, 31) + "3", credit: false, issue_date: "2026-11-22", due_date: "2026-12-06" },
          { number: 21, title: "New bathroom", status: "sent", total_minor: 339500, currency_code: "EUR", public_key: KEY.slice(0, 31) + "4", credit: false, issue_date: "2026-12-09", due_date: "2026-12-23" },
        ],
      }}
    />
  );
}

/** Local design preview of the customer page and the import screen. Never available in production. */
export default function PortalPreview(props: { searchParams: Promise<{ lang?: string; import?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PublicShell>
      <Suspense>
        <Preview searchParams={props.searchParams} />
      </Suspense>
    </PublicShell>
  );
}
