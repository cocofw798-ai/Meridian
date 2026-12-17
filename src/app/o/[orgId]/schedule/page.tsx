import type { Metadata } from "next";
import { T } from "@/components/i18n/lang-provider";
import { ScheduleView, type CalEntry, type CalTone } from "@/components/schedule/schedule-view";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { addDays, isDay, localParts, mondayOf, monthGrid } from "@/lib/cal";
import { can } from "@/lib/permissions";
import { zonedToUtc } from "@/lib/zoned-time";
import { listBookingsBetween } from "@/modules/business-page/queries";
import { todayIn } from "@/modules/invoices/status";
import { listJobs, listScheduledJobs } from "@/modules/jobs/queries";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage({ params, searchParams }: PageProps<"/o/[orgId]/schedule">) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { organization, role } = await getOrganizationContext(orgId);
  const tz = organization.timezone;
  const today = todayIn(tz);
  const view = sp.view === "week" ? "week" : "month";
  const anchor = isDay(sp.date) ? sp.date : today;
  const kind = sp.kind === "job" || sp.kind === "booking" ? sp.kind : "all";
  const who = typeof sp.who === "string" ? sp.who : null;

  // What is shown, plus this week (for the numbers and today's list).
  const shownStart = view === "month" ? monthGrid(anchor)[0] : mondayOf(anchor);
  const shownEnd = view === "month" ? addDays(monthGrid(anchor)[41], 1) : addDays(mondayOf(anchor), 7);
  const thisWeek = mondayOf(today);
  const startDay = [shownStart, thisWeek].sort()[0];
  const endDay = [shownEnd, addDays(thisWeek, 7)].sort()[1];
  const from = zonedToUtc(`${startDay}T00:00`, tz) ?? new Date().toISOString();
  const to = zonedToUtc(`${endDay}T00:00`, tz) ?? from;

  const [scheduled, all, bookings, members] = await Promise.all([
    listScheduledJobs(orgId, from, to),
    listJobs(orgId, { limit: 300 }),
    listBookingsBetween(orgId, from, to),
    listMembers(orgId),
  ]);
  const names = new Map(members.map((m) => [m.userId, m.displayName || m.email.split("@")[0]]));

  const span = (startsAt: string, endsAt: string | null) => {
    const s = localParts(startsAt, tz);
    if (!endsAt) return { day: s.day, startMin: s.minute, endMin: Math.min(24 * 60, s.minute + 60) };
    const e = localParts(endsAt, tz);
    return { day: s.day, startMin: s.minute, endMin: e.day === s.day ? Math.max(e.minute, s.minute + 15) : 24 * 60 };
  };

  const everything: Array<CalEntry & { assigneeId: string | null }> = [
    ...scheduled.jobs.map((j) => ({
      id: j.id,
      kind: "job" as const,
      ...span(j.startsAt!, j.endsAt),
      title: j.title,
      customer: j.customerName,
      href: `/o/${orgId}/jobs/${j.id}`,
      tone: (j.status === "cancelled" ? "planned" : j.status) as CalTone,
      assignee: j.assignedTo ? (names.get(j.assignedTo) ?? null) : null,
      assigneeId: j.assignedTo,
    })),
    ...bookings.map((b) => ({
      id: b.id,
      kind: "booking" as const,
      ...span(b.startsAt, b.endsAt),
      title: b.name,
      customer: b.message,
      href: `/o/${orgId}/bookings`,
      tone: "booking" as const,
      assignee: null,
      assigneeId: null,
    })),
  ].sort((a, b) => a.day.localeCompare(b.day) || a.startMin - b.startMin);

  const entries = everything.filter((e) => (kind === "all" || e.kind === kind) && (!who || e.assigneeId === who));
  const canWrite = can.writeQuotes(role);

  return (
    <>
      <PageHeader title="Schedule" description="Your jobs and bookings, by month or week." />
      {!scheduled.ready ? (
        <Alert tone="info"><T>The schedule is almost ready. It switches on after the next database update.</T></Alert>
      ) : (
        <ScheduleView
          d={{
            basePath: `/o/${orgId}/schedule`,
            view,
            anchor,
            today,
            nowMinute: localParts(new Date().toISOString(), tz).minute,
            entries,
            todayEntries: everything.filter((e) => e.day === today),
            unscheduled: all.jobs
              .filter((j) => !j.startsAt && (j.status === "planned" || j.status === "busy"))
              .map((j) => ({ id: j.id, title: j.title, href: `/o/${orgId}/jobs/${j.id}` })),
            people: members.length > 1 ? members.map((m) => ({ id: m.userId, name: names.get(m.userId) ?? "" })) : [],
            who,
            kind,
            weekCount: everything.filter((e) => e.day >= thisWeek && e.day < addDays(thisWeek, 7)).length,
            newHref: canWrite ? `/o/${orgId}/jobs/new` : null,
          }}
        />
      )}
    </>
  );
}
