import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { InvoicesListView } from "@/components/invoices/invoices-list-view";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { demoInvoices } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { parseInvoiceFilter } from "@/modules/invoices/queries";
import { todayIn } from "@/modules/invoices/status";

export const metadata: Metadata = {
  title: "Demo invoices",
  description: "See Meridian's invoices list with example invoices: what's due, what's late, what's paid. No account needed.",
};

const TZ = "Europe/Amsterdam";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function List({ searchParams }: { searchParams: SP }) {
  await connection();
  const filter = parseInvoiceFilter((await searchParams).status);
  const today = todayIn(TZ);
  const { invoices, summary } = demoInvoices(filter, today);
  return (
    <InvoicesListView
      d={{ orgId: DEMO_ORG, basePath: "/demo/invoices", filter, summary, invoices, timeZone: TZ, canWrite: true, thisYear: Number(today.slice(0, 4)), exports: false }}
    />
  );
}

/** The invoices list with example data. Tabs work; nothing is saved. */
export default function DemoInvoicesPage({ searchParams }: { searchParams: SP }) {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader
          title="Invoices"
          description="Bill the work and keep track of who has paid."
          action={
            <ButtonLink href="#">
              <Icon name="plus" className="h-4 w-4" /> <T>New invoice</T>
            </ButtonLink>
          }
        />
        <Suspense>
          <List searchParams={searchParams} />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
