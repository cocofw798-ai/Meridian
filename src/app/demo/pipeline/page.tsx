import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { LeadBoard } from "@/components/leads/lead-board";
import { LeadsSummaryPanel } from "@/components/leads/leads-summary";
import { summarizeLeads } from "@/modules/leads/summary";
import { nowMs } from "@/modules/jobs/list";
import { PageHeader } from "@/components/ui/page-header";
import { demoBoardData } from "@/lib/demo/board-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";

export const metadata: Metadata = {
  title: "Demo pipeline",
  description: "Drag example leads from New to Won on Meridian's pipeline board. No account needed.",
};

async function Board() {
  await connection();
  const data = demoBoardData();
  return (
    <>
      <LeadsSummaryPanel s={summarizeLeads(data.leads, nowMs())} won={data.won} currency={data.currency} listHref={() => "/demo/pipeline"} />
      <LeadBoard orgId={DEMO_ORG} data={data} canWrite timezone="Europe/Amsterdam" demo />
    </>
  );
}

/** The pipeline board with example leads. Dragging works; nothing is saved. */
export default function DemoPipelinePage() {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <PageHeader title="Leads" description="People who might become customers." />
        <Suspense>
          <Board />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
