import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { dayPartFor } from "@/components/hub/day-part";
import { HubView } from "@/components/hub/hub-view";
import { DemoShell } from "@/components/demo/demo-shell";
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
  const months = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      timeZone: "UTC",
    }).format(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 15)),
  );
  return (
    <HubView
      data={{
        ...demoHubData(dayPartFor(hour), false, today, months),
        firstName: "Sam",
        hour,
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
      <DemoShell orgId={DEMO_ORG} top={11}>
        <Suspense>
          <Hub />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
