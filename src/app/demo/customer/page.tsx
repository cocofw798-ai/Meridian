import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CustomerProfileView } from "@/components/customers/customer-profile-view";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { demoCustomerProfile } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { invoiceNumber, todayIn } from "@/modules/invoices/status";
import { nowMs } from "@/modules/jobs/list";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Demo customer",
  description: "See one customer in Meridian: what they paid, what they owe, a reminder ready to send, and everything you did together. No account needed.",
};

const TZ = "Europe/Amsterdam";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function Profile({ searchParams }: { searchParams: SP }) {
  await connection();
  const c = (await searchParams).c;
  const x = demoCustomerProfile(typeof c === "string" ? c : "c-tom-de-groot", todayIn(TZ), nowMs());
  const chase = x.profile.chase;
  return (
    <CustomerProfileView
      d={{
        orgId: DEMO_ORG,
        base: `/o/${DEMO_ORG}`,
        name: x.name,
        email: x.email,
        phone: x.phone,
        since: x.since,
        currency: "EUR",
        timeZone: TZ,
        profile: x.profile,
        chase: chase
          ? {
              orgId: DEMO_ORG,
              kind: chase.kind,
              id: chase.id,
              label: chase.kind === "invoice" ? invoiceNumber(chase.number) : "",
              title: chase.title,
              overdueSince: chase.kind === "invoice" ? chase.overdueSince : null,
              url: `${env.siteUrl}/demo/quote`,
              business: "Koster Tiling",
              customerName: x.name,
              email: x.email,
              phone: x.phone,
              timeZone: TZ,
            }
          : null,
        newQuoteHref: "#",
        newInvoiceHref: "#",
        newJobHref: "#",
        demo: true,
      }}
    />
  );
}

/** One example customer. The reminder can be read and edited; nothing is sent or saved. */
export default function DemoCustomerPage({ searchParams }: { searchParams: SP }) {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <Suspense>
          <Profile searchParams={searchParams} />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
