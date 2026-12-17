import type { JobListItem } from "./queries";

export type JobFilter = "active" | "invoice" | "invoiced" | "cancelled" | "all";

export function parseJobFilter(value: unknown): JobFilter {
  return value === "invoice" || value === "invoiced" || value === "cancelled" || value === "all" ? value : "active";
}

export type JobsSummary = {
  busyCount: number;
  plannedCount: number;
  doneCount: number;
  invoicedCount: number;
  cancelledCount: number;
  /** Value of work won and not invoiced yet (planned, busy, done). */
  inHandMinor: number;
  /** Value of done jobs still to invoice. */
  toInvoiceMinor: number;
  /** Jobs starting in the next 7 days. */
  weekCount: number;
  /** Planned jobs with no date yet. */
  unscheduledCount: number;
};

const DAY = 86_400_000;

/** The current moment, kept out of components so rendering stays pure. */
export function nowMs(): number {
  return Date.now();
}

/** Sorts and filters the jobs for one tab, and adds up the panel at the top. */
export function buildJobList(jobs: JobListItem[], filter: JobFilter, now: number): { jobs: JobListItem[]; summary: JobsSummary } {
  const by = (s: JobListItem["status"]) => jobs.filter((j) => j.status === s);
  const value = (list: JobListItem[]) => list.reduce((a, j) => a + (j.valueMinor ?? 0), 0);
  const busy = by("busy");
  const planned = by("planned");
  const done = by("done");
  const start = (j: JobListItem) => (j.startsAt ? Date.parse(j.startsAt) : Number.POSITIVE_INFINITY);

  const shown =
    filter === "active"
      ? [...busy.sort((a, b) => start(a) - start(b)), ...planned.sort((a, b) => start(a) - start(b))]
      : filter === "invoice"
        ? done.sort((a, b) => a.statusChangedAt.localeCompare(b.statusChangedAt))
        : filter === "invoiced"
          ? by("invoiced").slice(0, 50)
          : filter === "cancelled"
            ? by("cancelled").slice(0, 50)
            : jobs;

  return {
    jobs: shown,
    summary: {
      busyCount: busy.length,
      plannedCount: planned.length,
      doneCount: done.length,
      invoicedCount: by("invoiced").length,
      cancelledCount: by("cancelled").length,
      inHandMinor: value([...busy, ...planned, ...done]),
      toInvoiceMinor: value(done),
      weekCount: [...planned, ...busy].filter((j) => {
        const t = start(j);
        return t >= now - DAY / 2 && t < now + 7 * DAY;
      }).length,
      unscheduledCount: planned.filter((j) => !j.startsAt).length,
    },
  };
}

/** Whole calendar days from `now` to `iso` in a timezone: 0 today, 1 tomorrow, -2 two days ago. */
export function daysFrom(iso: string, now: number, timeZone: string): number {
  const ymd = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
  return Math.round((Date.parse(`${ymd(Date.parse(iso))}T00:00:00Z`) - Date.parse(`${ymd(now)}T00:00:00Z`)) / DAY);
}
