import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { QuotesListView } from "@/components/quotes/quotes-list-view";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { demoQuotes } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { parseQuoteFilter } from "@/modules/quotes/queries";

export const metadata: Metadata = {
  title: "Demo quotes",
  description: "See Meridian's quotes list with example quotes: what's waiting, what's won, who opened it. No account needed.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

async function List({ searchParams }: { searchParams: SP }) {
  await connection();
  const filter = parseQuoteFilter((await searchParams).status);
  const { quotes, counts, summary } = demoQuotes(filter);
  return (
    <QuotesListView
      d={{ orgId: DEMO_ORG, basePath: "/demo/quotes", filter, counts, summary, quotes, timeZone: "Europe/Amsterdam", canWrite: true, exportHref: null }}
    />
  );
}

/** The quotes list with example data. Tabs work; nothing is saved. */
export default function DemoQuotesPage({ searchParams }: { searchParams: SP }) {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader
          title="Quotes"
          description="Price the job, send a link, get a yes."
          action={
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="#" variant="secondary">
                <Icon name="repeat" className="h-4 w-4" /> <T>Templates</T>
              </ButtonLink>
              <ButtonLink href="#">
                <Icon name="plus" className="h-4 w-4" /> <T>New quote</T>
              </ButtonLink>
            </div>
          }
        />
        <Suspense>
          <List searchParams={searchParams} />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
