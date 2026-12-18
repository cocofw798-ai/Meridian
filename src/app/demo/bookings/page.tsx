import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookingsView } from "@/components/bookings/bookings-view";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { PageHeader } from "@/components/ui/page-header";
import { demoBookings } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { buildBookingsOverview } from "@/modules/business-page/bookings-list";
import { nowMs } from "@/modules/jobs/list";

export const metadata: Metadata = {
  title: "Demo bookings",
  description: "See Meridian's bookings with example data: requests to answer, the next visit and the week ahead. No account needed.",
};

const TZ = "Europe/Amsterdam";

async function View() {
  await connection();
  const now = nowMs();
  return (
    <BookingsView
      d={{ orgId: DEMO_ORG, business: "Koster Tiling", timeZone: TZ, now, overview: buildBookingsOverview(demoBookings(now), now, TZ), canWrite: true, settingsHref: "#" }}
    />
  );
}

/** Bookings with example data. Buttons explain the demo; nothing is saved. */
export default function DemoBookingsPage() {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader title="Bookings" description="Times customers booked on your page." />
        <Suspense>
          <View />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
