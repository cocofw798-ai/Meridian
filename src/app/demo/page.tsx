import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { dayPartFor } from "@/components/hub/day-part";
import { HubView } from "@/components/hub/hub-view";
import { Logo } from "@/components/logo";
import { BottomNav, SideNav } from "@/components/org/org-nav";
import { DEMO_ORG, demoHubData } from "@/lib/demo/hub-data";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "See Meridian with example data: leads, quotes, invoices and your month at a glance. No account needed.",
};

const TZ = "Europe/Amsterdam";

async function Hub() {
  await connection();
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: TZ,
    }).format(now),
  );
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  })
    .format(now)
    .replace(",", "");
  const months = Array.from({ length: 6 }, (_, i) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      timeZone: "UTC",
    }).format(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 15)),
  );
  return (
    <HubView
      data={{
        ...demoHubData(dayPartFor(hour), false, today, months),
        firstName: "Sam",
        canSetGoal: false,
      }}
    />
  );
}

/** The app with example data, open to anyone. Nothing here reads or writes real data. */
export default function DemoPage() {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <div className="min-h-dvh">
        <aside className="fixed top-11 bottom-0 left-0 z-30 hidden w-64 flex-col bg-chrome px-3 py-4 md:flex">
          <div className="mb-5 px-2">
            <Logo tone="light" />
          </div>
          <SideNav orgId={DEMO_ORG} badges={{ leads: 3 }} />
        </aside>
        <header className="sticky top-11 z-30 bg-chrome md:hidden">
          <div className="flex h-14 items-center gap-2 px-3">
            <Logo tone="light" markOnly />
            <span className="text-sm font-medium text-chrome-ink">
              Koster Tiling
            </span>
          </div>
        </header>
        <main className="px-4 pt-6 pb-28 md:ml-64 md:px-10 md:pt-10 md:pb-12">
          <div className="mx-auto max-w-4xl">
            <Suspense>
              <Hub />
            </Suspense>
          </div>
        </main>
        <BottomNav orgId={DEMO_ORG} badges={{ leads: 3 }} />
      </div>
    </DemoGuard>
  );
}
