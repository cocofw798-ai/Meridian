import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { JobsListView } from "@/components/jobs/jobs-list-view";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { demoJobs } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { nowMs, parseJobFilter } from "@/modules/jobs/list";

export const metadata: Metadata = {
  title: "Demo jobs",
  description: "See Meridian's jobs page with example jobs: what's underway, what's next, what's ready to invoice. No account needed.",
};

const TZ = "Europe/Amsterdam";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function List({ searchParams }: { searchParams: SP }) {
  await connection();
  const filter = parseJobFilter((await searchParams).status);
  const now = nowMs();
  const { jobs, summary } = demoJobs(filter, now);
  return (
    <JobsListView d={{ orgId: DEMO_ORG, basePath: "/demo/jobs", filter, summary, jobs, currency: "EUR", timeZone: TZ, now, canWrite: true }} />
  );
}

/** The jobs page with example data. Tabs work; nothing is saved. */
export default function DemoJobsPage({ searchParams }: { searchParams: SP }) {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader
          title="Jobs"
          description="The work you've won: plan it, do it, invoice it."
          action={
            <ButtonLink href="#" size="sm">
              <Icon name="plus" className="h-4 w-4" /> <T>New job</T>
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
