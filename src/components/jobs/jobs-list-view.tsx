import Link from "next/link";
import { MoneySummary } from "@/components/docs/money-summary";
import { StatusTabs } from "@/components/docs/status-tabs";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { daysFrom, type JobFilter, type JobsSummary } from "@/modules/jobs/list";
import type { JobListItem } from "@/modules/jobs/queries";
import { JOB_STATUS_META } from "@/modules/jobs/status";

export type JobsListData = {
  orgId: string;
  basePath: string;
  filter: JobFilter;
  summary: JobsSummary;
  jobs: JobListItem[];
  currency: string;
  timeZone: string;
  now: number;
  canWrite: boolean;
};

/** "In 3 days", "Started yesterday", "Done 4 Dec": where the job stands in time. */
function WhenLine({ job, now, timeZone }: { job: JobListItem; now: number; timeZone: string }) {
  if (job.status === "done") {
    const d = new Date(job.statusChangedAt).toLocaleDateString("en", { day: "numeric", month: "short", timeZone });
    return (
      <span className="inline-flex items-center gap-1.5 text-brand-700">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-500" />
        <T vars={{ date: d }}>{"Done {date}, ready to invoice"}</T>
      </span>
    );
  }
  if (job.status !== "planned" && job.status !== "busy") return null;
  if (!job.startsAt) {
    return (
      <span className="inline-flex items-center gap-1.5 text-ink-faint">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-line" />
        <T>Not scheduled yet</T>
      </span>
    );
  }
  const d = daysFrom(job.startsAt, now, timeZone);
  if (job.status === "busy") {
    return (
      <span className="inline-flex items-center gap-1.5 text-saffron-700">
        <span aria-hidden className="relative flex h-1.5 w-1.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-saffron-400 opacity-75 motion-reduce:hidden" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-saffron-500" />
        </span>
        {d >= 0 ? <T>Started today</T> : d === -1 ? <T>Started yesterday</T> : <T vars={{ n: -d }}>{"Started {n} days ago"}</T>}
      </span>
    );
  }
  const late = d < 0;
  const soon = d >= 0 && d <= 1;
  return (
    <span className={cn("inline-flex items-center gap-1.5", late ? "text-brick-700" : soon ? "text-sky-700" : "text-ink-faint")}>
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", late ? "bg-brick-500" : soon ? "bg-sky-500" : "bg-line")} />
      {late ? (
        <T>Should have started</T>
      ) : d === 0 ? (
        <T>Today</T>
      ) : d === 1 ? (
        <T>Tomorrow</T>
      ) : (
        <T vars={{ n: d }}>{"In {n} days"}</T>
      )}
    </span>
  );
}

function DateTile({ job, timeZone }: { job: JobListItem; timeZone: string }) {
  if (!job.startsAt) {
    return (
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted text-ink-faint">
        <Icon name="briefcase" className="h-5 w-5" />
      </span>
    );
  }
  const date = new Date(job.startsAt);
  const month = date.toLocaleDateString("en", { month: "short", timeZone });
  const day = date.toLocaleDateString("en", { day: "numeric", timeZone });
  return (
    <span
      className={cn(
        "flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl leading-none ring-1",
        job.status === "busy" ? "bg-saffron-50 text-saffron-800 ring-saffron-200" : "bg-muted text-ink ring-line",
      )}
    >
      <span className="text-[10px] font-semibold tracking-wide uppercase opacity-70">{month}</span>
      <span className="mt-0.5 font-display text-lg tabular-nums">{day}</span>
    </span>
  );
}

function JobRow({ d, job, index }: { d: JobsListData; job: JobListItem; index: number }) {
  const meta = JOB_STATUS_META[job.status];
  const time = job.startsAt
    ? new Date(job.startsAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: d.timeZone })
    : null;
  const sub = [job.customerName, time, job.address].filter(Boolean).join(" · ");
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link href={`/o/${d.orgId}/jobs/${job.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
        <DateTile job={job} timeZone={d.timeZone} />
        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-medium", job.status === "cancelled" && "text-ink-faint line-through")}>{job.title}</p>
          {sub ? <p className="mt-0.5 truncate text-sm text-ink-soft">{sub}</p> : null}
          <span className="mt-1.5 flex text-xs empty:hidden">
            <WhenLine job={job} now={d.now} timeZone={d.timeZone} />
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {job.valueMinor !== null ? <span className="font-semibold tabular-nums">{formatMoney(job.valueMinor, d.currency)}</span> : null}
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
        </div>
      </Link>
    </li>
  );
}

/** The jobs page: work in hand up top, stage tabs, then the jobs in date order. */
export function JobsListView({ d }: { d: JobsListData }) {
  const { summary: s, filter, basePath, orgId, currency: cur } = d;
  const href = (k: string) => (k === "active" ? basePath : `${basePath}?status=${k}`);
  const active = s.busyCount + s.plannedCount;
  const empty: Record<JobFilter, string> = {
    active: "Nothing planned or underway. Open an accepted quote and tap “Plan the job”, or plan one here.",
    invoice: "No finished jobs waiting for an invoice.",
    invoiced: "Jobs you've invoiced show up here.",
    cancelled: "No cancelled jobs.",
    all: "Plan a job here, or open an accepted quote and tap “Plan the job”.",
  };

  return (
    <>
      <MoneySummary
        label="Work in hand"
        totalMinor={s.inHandMinor}
        currency={cur}
        note={<T vars={{ n: active }}>{active === 1 ? "{n} job planned or underway" : "{n} jobs planned or underway"}</T>}
        barLabel="Jobs by stage"
        segments={[
          { key: "busy", label: "Busy", value: s.busyCount, shown: String(s.busyCount), bar: "bg-saffron-400", href: href("active") },
          { key: "planned", label: "Planned", value: s.plannedCount, shown: String(s.plannedCount), bar: "bg-sky-400", href: href("active") },
          { key: "invoice", label: "To invoice", value: s.doneCount, shown: String(s.doneCount), bar: "bg-brand-400", href: href("invoice") },
        ]}
        side={[
          {
            icon: "receipt",
            label: "To invoice",
            value: formatMoney(s.toInvoiceMinor, cur, { compact: true }),
            note: s.doneCount ? <T vars={{ n: s.doneCount }}>{s.doneCount === 1 ? "{n} job done" : "{n} jobs done"}</T> : "All invoiced",
          },
          {
            icon: "calendar",
            label: "Next 7 days",
            value: String(s.weekCount),
            note: s.unscheduledCount ? <T vars={{ n: s.unscheduledCount }}>{"{n} without a date"}</T> : "Everything has a date",
            tone: s.unscheduledCount ? "warn" : undefined,
          },
        ]}
      />

      <StatusTabs
        active={filter}
        tabs={[
          { key: "active", label: "Active", href: href("active"), count: active, dot: "bg-saffron-500" },
          { key: "invoice", label: "To invoice", href: href("invoice"), count: s.doneCount, dot: "bg-brand-500" },
          { key: "invoiced", label: "Invoiced", href: href("invoiced"), count: s.invoicedCount },
          { key: "cancelled", label: "Cancelled", href: href("cancelled") },
          { key: "all", label: "All", href: href("all") },
        ]}
      />

      <Card className="overflow-hidden">
        {d.jobs.length === 0 ? (
          <EmptyState
            icon="briefcase"
            title={active + s.doneCount + s.invoicedCount + s.cancelledCount === 0 ? "No jobs yet" : "Nothing here"}
            description={empty[filter]}
            action={
              d.canWrite && (filter === "active" || filter === "all") ? (
                <ButtonLink href={`/o/${orgId}/jobs/new`}>
                  <Icon name="plus" className="h-4 w-4" /> <T>Plan a job</T>
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <ul key={filter} className="divide-y divide-line/70">
            {d.jobs.map((job, i) => (
              <JobRow key={job.id} d={d} job={job} index={i} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
