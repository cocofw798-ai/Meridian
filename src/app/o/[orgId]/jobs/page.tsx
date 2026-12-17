import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import { JobsListView } from "@/components/jobs/jobs-list-view";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { buildJobList, nowMs, parseJobFilter } from "@/modules/jobs/list";
import { listJobsWithValue } from "@/modules/jobs/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({ params, searchParams }: PageProps<"/o/[orgId]/jobs">) {
  const { orgId } = await params;
  const filter = parseJobFilter((await searchParams).status);
  const { organization, role } = await getOrganizationContext(orgId);
  const canWrite = can.writeQuotes(role);
  const { ready, jobs: all } = await listJobsWithValue(orgId);
  const now = nowMs();
  const { jobs, summary } = buildJobList(all, filter, now);

  return (
    <>
      <PageHeader
        title="Jobs"
        description="The work you've won: plan it, do it, invoice it."
        action={
          <div className="flex gap-2">
            <ButtonLink href={`/o/${orgId}/schedule`} variant="secondary" size="sm"><Icon name="calendar" className="h-4 w-4" /> <T>Schedule</T></ButtonLink>
            {canWrite && ready ? <ButtonLink href={`/o/${orgId}/jobs/new`} size="sm"><Icon name="plus" className="h-4 w-4" /> <T>New job</T></ButtonLink> : null}
          </div>
        }
      />
      {!ready ? (
        <Alert tone="info"><T>Jobs are almost ready. They switch on after the next database update.</T></Alert>
      ) : (
        <JobsListView
          d={{ orgId, basePath: `/o/${orgId}/jobs`, filter, summary, jobs, currency: organization.currencyCode, timeZone: organization.timezone, now, canWrite }}
        />
      )}
    </>
  );
}
