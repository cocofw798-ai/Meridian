import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CustomersListView } from "@/components/customers/customers-list-view";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { demoCustomers } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { parseCustomerFilter } from "@/modules/contacts/money";
import { todayIn } from "@/modules/invoices/status";

export const metadata: Metadata = {
  title: "Demo customers",
  description: "See Meridian's customer list with example customers: who brings in the money, who owes you, who has a quote out. No account needed.",
};

const TZ = "Europe/Amsterdam";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function List({ searchParams }: { searchParams: SP }) {
  await connection();
  const filter = parseCustomerFilter((await searchParams).status);
  const { rows, summary } = demoCustomers(filter, todayIn(TZ), "");
  return (
    <CustomersListView
      d={{ orgId: DEMO_ORG, basePath: "/demo/customers", filter, search: "", summary, rows, currency: "EUR", canWrite: true, linkTop: false }}
    />
  );
}

/** The customer list with example data. Tabs work; nothing is saved. */
export default function DemoCustomersPage({ searchParams }: { searchParams: SP }) {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader
          title="Customers"
          description="People and businesses you work with."
          action={
            <ButtonLink href="#">
              <Icon name="plus" className="h-4 w-4" /> <T>Add customer</T>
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
