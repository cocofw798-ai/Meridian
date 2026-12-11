import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Icon } from "@/components/icons";
import { CommunityMark } from "@/components/logo";
import { isOperator } from "@/modules/founder/queries";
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
        <h1 className="mt-2 text-[40px] leading-[1.04] sm:text-6xl">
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
            className="lift group flex h-full min-h-56 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-ink/20 p-6 text-center hover:border-solid hover:bg-surface"
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink text-surface shadow-soft transition-transform duration-300 group-hover:rotate-90">
              <Icon name="plus" className="h-6 w-6" />
            </span>
            <span className="font-display text-xl">Build another business</span>
            <span className="max-w-60 text-sm text-ink-soft">A second trade, a new shop: each gets its own quotes, invoices and team.</span>
          </Link>
        </li>
      </ul>

      <Link
        href="/community"
        className="hero-panel lift group animate-enter relative mt-8 flex flex-col gap-4 overflow-hidden rounded-3xl bg-chrome p-6 text-chrome-ink shadow-glow sm:flex-row sm:items-center sm:p-7"
        style={{ "--i": orgs.length + 2 } as CSSProperties}
      >
        <span aria-hidden className="grid-lines absolute inset-0" />
        <span aria-hidden className="aurora -right-24 -bottom-40 h-72 w-[520px] opacity-60" />
        <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/[.06] ring-1 ring-white/10">
          <CommunityMark className="h-9 w-9" />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="block font-display text-2xl leading-tight">Community</span>
          <span className="mt-1 block text-sm text-chrome-soft">
            Post what your business does, find people by trade or school, and message them.
          </span>
        </span>
        <span className="relative inline-flex items-center gap-2 text-sm font-semibold">
          Open
          <Icon name="arrowRight" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </Link>

      <Suspense>
        <FounderLink />
      </Suspense>
    </>
  );
}

/** Only the founder sees this. */
async function FounderLink() {
  if (!(await isOperator())) return null;
  return (
    <Link href="/founder" className="lift mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-surface"><Icon name="chart" /></span>
      <span className="flex-1">
        <span className="block font-medium">Founder dashboard</span>
        <span className="block text-sm text-ink-soft">Sign-ups, activity, feedback and reports</span>
      </span>
      <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
    </Link>
  );
}

export default function OrganizationsPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
        <Suspense fallback={<PageSkeleton />}>
          <Businesses />
        </Suspense>
      </main>
    </>
  );
}
