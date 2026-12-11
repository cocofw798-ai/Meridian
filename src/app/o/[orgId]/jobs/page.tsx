import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { listJobs, type JobSummary } from "@/modules/jobs/queries";
import { JOB_STATUS_META } from "@/modules/jobs/status";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Jobs" };

const GROUPS: Array<{ key: JobSummary["status"]; title: string }> = [
  { key: "busy", title: "Busy" },
  { key: "planned", title: "Planned" },
  { key: "done", title: "Done, still to invoice" },
  { key: "invoiced", title: "Invoiced" },
  { key: "cancelled", title: "Cancelled" },
];

export default async function JobsPage({ params }: PageProps<"/o/[orgId]/jobs">) {
  const { orgId } = await params;
  const { organization, role } = await getOrganizationContext(orgId);
  const canWrite = can.writeQuotes(role);
  const { ready, jobs } = await listJobs(orgId);
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: organization.timezone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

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
      ) : jobs.length === 0 ? (
        <EmptyState
          icon="briefcase"
          title="No jobs yet"
          description="Plan a job here, or open an accepted quote and tap “Plan the job”."
          action={canWrite ? <ButtonLink href={`/o/${orgId}/jobs/new`}><T>Plan a job</T></ButtonLink> : undefined}
        />
      ) : (
        <div className="max-w-2xl space-y-6">
          {GROUPS.map((g) => {
            const items = jobs.filter((j) => j.status === g.key);
            if (!items.length) return null;
            const list = g.key === "invoiced" || g.key === "cancelled" ? items.slice(0, 20) : items;
            return (
              <section key={g.key}>
                <h2 className="mb-2 text-sm font-semibold text-ink-soft">{g.title} <span className="text-ink-faint">· {items.length}</span></h2>
                <Card className="overflow-hidden">
                  <ul className="divide-y divide-line">
                    {list.map((j) => (
                      <li key={j.id}>
                        <Link href={`/o/${orgId}/jobs/${j.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft"><Icon name="briefcase" className="h-5 w-5" /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{j.title}</span>
                            <span className="block truncate text-sm text-ink-soft">
                              {[j.customerName, j.startsAt ? when.format(new Date(j.startsAt)) : null].filter(Boolean).join(" · ") || "Not scheduled"}
                            </span>
                          </span>
                          <Badge tone={JOB_STATUS_META[j.status].tone} dot>{JOB_STATUS_META[j.status].label}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
