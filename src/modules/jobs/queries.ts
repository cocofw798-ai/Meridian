import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204", "PGRST202", "22P02"]);

export type JobStatus = "planned" | "busy" | "done" | "invoiced" | "cancelled";

export const JOB_STATUSES: JobStatus[] = ["planned", "busy", "done", "invoiced", "cancelled"];

export type JobSummary = {
  id: string;
  title: string;
  status: JobStatus;
  startsAt: string | null;
  endsAt: string | null;
  address: string | null;
  contactId: string | null;
  customerName: string | null;
  assignedTo: string | null;
  statusChangedAt: string;
  createdAt: string;
};

export type ChecklistItem = { id: string; body: string; done: boolean; doneAt: string | null };

export type TimeEntry = {
  id: string;
  userId: string | null;
  startedAt: string;
  endedAt: string | null;
  note: string | null;
  invoiceId: string | null;
};

export type Job = JobSummary & {
  notes: string | null;
  quoteId: string | null;
  invoiceId: string | null;
  invoiceStatus: string | null;
  checklist: ChecklistItem[];
  time: TimeEntry[];
};

const SUMMARY = "id, title, status, starts_at, ends_at, address, contact_id, assigned_to, status_changed_at, created_at, contacts(name)";

type SummaryRow = {
  id: string;
  title: string;
  status: JobStatus;
  starts_at: string | null;
  ends_at: string | null;
  address: string | null;
  contact_id: string | null;
  assigned_to: string | null;
  status_changed_at: string;
  created_at: string;
  contacts: { name: string } | null;
};

function toSummary(r: SummaryRow): JobSummary {
  return {
    id: r.id,
    title: r.title,
    status: r.status,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    address: r.address,
    contactId: r.contact_id,
    customerName: r.contacts?.name ?? null,
    assignedTo: r.assigned_to,
    statusChangedAt: r.status_changed_at,
    createdAt: r.created_at,
  };
}

/** Jobs, newest first, optionally for one customer. `ready` is false until the migration has run. */
export async function listJobs(orgId: string, opts: { contactId?: string; limit?: number } = {}): Promise<{ ready: boolean; jobs: JobSummary[] }> {
  const supabase = await createClient();
  let query = supabase.from("jobs").select(SUMMARY).eq("organization_id", orgId);
  if (opts.contactId) query = query.eq("contact_id", opts.contactId);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(opts.limit ?? 300);
  if (error && NOT_READY.has(error.code)) return { ready: false, jobs: [] };
  if (error) throw new Error("Could not load jobs");
  return { ready: true, jobs: (data as unknown as SummaryRow[]).map(toSummary) };
}

/** A job with the value of the quote it came from, when there is one. */
export type JobListItem = JobSummary & { valueMinor: number | null };

/**
 * Jobs for the jobs page, with each one's quote total. If the quote can't be
 * joined (older database), the jobs still load, just without values.
 */
export async function listJobsWithValue(orgId: string): Promise<{ ready: boolean; jobs: JobListItem[] }> {
  const supabase = await createClient();
  const run = (columns: string) =>
    supabase.from("jobs").select(columns).eq("organization_id", orgId).order("created_at", { ascending: false }).limit(300);
  const withValue = await run(`${SUMMARY}, quotes(total_minor)`);
  if (!withValue.error) {
    const rows = withValue.data as unknown as Array<SummaryRow & { quotes: { total_minor: number } | null }>;
    return { ready: true, jobs: rows.map((r) => ({ ...toSummary(r), valueMinor: r.quotes?.total_minor ?? null })) };
  }
  const { ready, jobs } = await listJobs(orgId);
  return { ready, jobs: jobs.map((j) => ({ ...j, valueMinor: null })) };
}

/** Scheduled jobs that overlap [from, to). */
export async function listScheduledJobs(orgId: string, from: string, to: string): Promise<{ ready: boolean; jobs: JobSummary[] }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(SUMMARY)
    .eq("organization_id", orgId)
    .neq("status", "cancelled")
    .not("starts_at", "is", null)
    .lt("starts_at", to)
    // Jobs that started up to two weeks earlier may still be running.
    .gte("starts_at", new Date(new Date(from).getTime() - 14 * 86400000).toISOString())
    .order("starts_at")
    .limit(500);
  if (error && NOT_READY.has(error.code)) return { ready: false, jobs: [] };
  if (error) throw new Error("Could not load the schedule");
  const start = new Date(from).getTime();
  const jobs = (data as unknown as SummaryRow[])
    .map(toSummary)
    .filter((j) => new Date(j.endsAt ?? j.startsAt ?? from).getTime() >= start);
  return { ready: true, jobs };
}

export async function getJob(orgId: string, jobId: string): Promise<Job> {
  const supabase = await createClient();
  const [job, checklist, time] = await Promise.all([
    supabase
      .from("jobs")
      .select(`${SUMMARY}, notes, quote_id, invoice_id, invoices(status)`)
      .eq("organization_id", orgId)
      .eq("id", jobId)
      .maybeSingle(),
    supabase
      .from("job_checklist_items")
      .select("id, body, done, done_at")
      .eq("organization_id", orgId)
      .eq("job_id", jobId)
      .order("position")
      .order("created_at"),
    supabase
      .from("time_entries")
      .select("id, user_id, started_at, ended_at, note, invoice_id")
      .eq("organization_id", orgId)
      .eq("job_id", jobId)
      .order("started_at", { ascending: false }),
  ]);
  if (job.error || checklist.error || time.error) throw new Error("Could not load the job");
  if (!job.data) notFound();
  const r = job.data as unknown as SummaryRow & { notes: string | null; quote_id: string | null; invoice_id: string | null; invoices: { status: string } | null };
  return {
    ...toSummary(r),
    notes: r.notes,
    quoteId: r.quote_id,
    invoiceId: r.invoice_id,
    invoiceStatus: r.invoices?.status ?? null,
    checklist: checklist.data.map((c) => ({ id: c.id, body: c.body, done: c.done, doneAt: c.done_at })),
    time: time.data.map((t) => ({ id: t.id, userId: t.user_id, startedAt: t.started_at, endedAt: t.ended_at, note: t.note, invoiceId: t.invoice_id })),
  };
}

/** The signed-in person's running timer in this business, if any. */
export async function getRunningTimer(orgId: string, userId: string): Promise<{ id: string; jobId: string; jobTitle: string; startedAt: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_entries")
    .select("id, job_id, started_at, jobs(title)")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .is("ended_at", null)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as unknown as { id: string; job_id: string; started_at: string; jobs: { title: string } | null };
  return { id: r.id, jobId: r.job_id, jobTitle: r.jobs?.title ?? "Job", startedAt: r.started_at };
}

/** Finished minutes on a set of time entries; billed and unbilled. */
export function minutesOf(entries: TimeEntry[]): { billed: number; unbilled: number } {
  let billed = 0;
  let unbilled = 0;
  for (const t of entries) {
    if (!t.endedAt) continue;
    const m = (new Date(t.endedAt).getTime() - new Date(t.startedAt).getTime()) / 60000;
    if (t.invoiceId) billed += m;
    else unbilled += m;
  }
  return { billed: Math.round(billed), unbilled: Math.round(unbilled) };
}

/** The job planned from a quote, if any. Null before the migration too. */
export async function jobForQuote(orgId: string, quoteId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("id")
    .eq("organization_id", orgId)
    .eq("quote_id", quoteId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return data.id;
}
