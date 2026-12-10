import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Icon } from "@/components/icons";
import { BusinessTile, FirstBusiness, plural } from "@/components/org/business-tile";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getMyDisplayName } from "@/modules/auth/queries";
import { getOrganizationPulse, listMyOrganizations } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Your businesses" };

function firstNameOf(name: string | null | undefined) {
  return name?.split(/\s+/)[0] ?? null;
}

async function Businesses() {
  await connection();
  const [orgs, name] = await Promise.all([listMyOrganizations(), getMyDisplayName()]);
  if (name === null) redirect("/welcome?next=/organizations");
  const firstName = firstNameOf(name);

  if (orgs.length === 0) return <FirstBusiness firstName={firstName} />;

  const pulses = await Promise.all(orgs.map((org) => getOrganizationPulse(org)));
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: orgs[0].timezone }).format(new Date());
  const newLeads = pulses.reduce((n, p) => n + p.newLeads, 0);
  const overdue = pulses.reduce((n, p) => n + p.overdue, 0);

  const summary = [
    newLeads ? plural(newLeads, "new inquiry", "new inquiries") : null,
    overdue ? plural(overdue, "overdue invoice", "overdue invoices") : null,
  ].filter(Boolean);

  return (
    <>
      <header className="animate-enter">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">{today}</p>
        <h1 className="mt-2 text-[40px] leading-[0.92] uppercase sm:text-6xl">
          {firstName ? `Hey ${firstName}.` : "Your businesses."}
        </h1>
        <p className="mt-3 max-w-xl text-[15px] text-ink-soft">
          {summary.length
            ? `${summary.join(" and ")} across ${plural(orgs.length, "business", "businesses")}.`
            : `All quiet across ${plural(orgs.length, "business", "businesses")}. A good moment to send a quote.`}
        </p>
      </header>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2">
        {orgs.map((org, i) => (
          <li key={org.id} className="animate-enter" style={{ "--i": i + 1 } as CSSProperties}>
            <BusinessTile org={org} pulse={pulses[i]} />
          </li>
        ))}
        <li className="animate-enter" style={{ "--i": orgs.length + 1 } as CSSProperties}>
          <Link
            href="/organizations/new"
            className="lift group flex h-full min-h-56 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-ink p-6 text-center hover:border-solid hover:bg-surface"
          >
            <span className="grid h-14 w-14 place-items-center rounded-xl border-2 border-ink bg-signal shadow-hard transition-transform group-hover:rotate-90">
              <Icon name="plus" className="h-6 w-6" />
            </span>
            <span className="font-display text-xl uppercase">Build another business</span>
            <span className="max-w-60 text-sm text-ink-soft">A second trade, a new shop: each gets its own quotes, invoices and team.</span>
          </Link>
        </li>
      </ul>
    </>
  );
}

export default function OrganizationsPage() {
  return (
    <>
      <TopBar>
        <Link href="/markets" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold hover:bg-ink/5">
          <Icon name="trendingUp" className="h-[18px] w-[18px]" /> Markets
        </Link>
      </TopBar>
      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
        <Suspense fallback={<PageSkeleton />}>
          <Businesses />
        </Suspense>
      </main>
    </>
  );
}
