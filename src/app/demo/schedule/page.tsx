import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { ScheduleView } from "@/components/schedule/schedule-view";
import { PageHeader } from "@/components/ui/page-header";
import { isDay, localParts } from "@/lib/cal";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { demoSchedule } from "@/lib/demo/schedule-data";

export const metadata: Metadata = {
  title: "Demo schedule",
  description: "See example jobs and bookings on Meridian's schedule, by month or week. No account needed.",
};

const TZ = "Europe/Amsterdam";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function Schedule({ searchParams }: { searchParams: SP }) {
  await connection();
  const sp = await searchParams;
  const now = localParts(new Date().toISOString(), TZ);
  const today = now.day;
  const data = demoSchedule(today);
  const kind = sp.kind === "job" || sp.kind === "booking" ? sp.kind : "all";
  const who = typeof sp.who === "string" ? sp.who : null;
  return (
    <ScheduleView
      d={{
        basePath: "/demo/schedule",
        view: sp.view === "week" ? "week" : "month",
        anchor: isDay(sp.date) ? sp.date : today,
        today,
        nowMinute: now.minute,
        entries: data.all.filter((e) => (kind === "all" || e.kind === kind) && (!who || e.who === who)),
        todayEntries: data.all.filter((e) => e.day === today).sort((a, b) => a.startMin - b.startMin),
        unscheduled: data.unscheduled,
        people: data.people,
        who,
        kind,
        weekCount: data.weekCount,
        newHref: "#",
      }}
    />
  );
}

/** The schedule with example jobs. Month, week and filters work; nothing is saved. */
export default function DemoSchedulePage({ searchParams }: { searchParams: SP }) {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader title="Schedule" description="Your jobs and bookings, by month or week." />
        <Suspense>
          <Schedule searchParams={searchParams} />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
