import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type CSSProperties } from "react";
import { TopBar } from "@/components/top-bar";
import { BusinessTile, FirstBusiness } from "@/components/org/business-tile";
import type { OrganizationPulse, OrganizationSummary } from "@/modules/organizations/queries";

const ORGS: Array<[OrganizationSummary, OrganizationPulse]> = [
  [
    { id: "00000000-0000-4000-8000-000000000001", name: "Koster Tiling", currencyCode: "EUR", timezone: "Europe/Amsterdam", role: "owner" },
    { newLeads: 2, quotesOut: 4, quotesOutMinor: 1_280_000, unpaid: 3, unpaidMinor: 342_500, overdue: 1 },
  ],
  [
    { id: "00000000-0000-4000-8000-000000000002", name: "Studio Brandt Painting", currencyCode: "EUR", timezone: "Europe/Berlin", role: "admin" },
    { newLeads: 3, quotesOut: 1, quotesOutMinor: 98_000, unpaid: 0, unpaidMinor: 0, overdue: 0 },
  ],
  [
    { id: "00000000-0000-4000-8000-000000000003", name: "Harbour Gardens", currencyCode: "GBP", timezone: "Europe/London", role: "member" },
    { newLeads: 0, quotesOut: 0, quotesOutMinor: 0, unpaid: 0, unpaidMinor: 0, overdue: 0 },
  ],
];

/** Local design preview of the businesses page. Never available in production. */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/businesses">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  if (sp.state === "empty") return <FirstBusiness firstName="Sam" />;
  return (
    <>
      <header className="animate-enter">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Thursday 10 December</p>
        <h1 className="mt-2 text-[40px] leading-[1.04] sm:text-6xl">Hey Sam.</h1>
        <p className="mt-3 max-w-xl text-[15px] text-ink-soft">5 new inquiries and 1 overdue invoice across 3 businesses.</p>
      </header>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2">
        {ORGS.map(([org, pulse], i) => (
          <li key={org.id} className="animate-enter" style={{ "--i": i + 1 } as CSSProperties}>
            <BusinessTile org={org} pulse={pulse} />
          </li>
        ))}
      </ul>
    </>
  );
}

export default function BusinessesPreview(props: PageProps<"/dev/businesses">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <TopBar nav={false} />
      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
        <Suspense>
          <Preview searchParams={props.searchParams} />
        </Suspense>
      </main>
    </>
  );
}
