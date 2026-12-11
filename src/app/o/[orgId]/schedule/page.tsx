import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { zonedToUtc } from "@/lib/zoned-time";
import { listBookingsBetween } from "@/modules/business-page/queries";
import { todayIn } from "@/modules/invoices/status";
import { listJobs, listScheduledJobs } from "@/modules/jobs/queries";
import { JOB_STATUS_META } from "@/modules/jobs/status";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Schedule" };

const DAYS = 14;

function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

type Entry = { kind: "job" | "booking"; id: string; startsAt: string; endsAt: string | null; title: string; sub: string | null; href: string; badge: { label: string; tone: "sky" | "amber" | "green" | "brand" | "neutral" | "violet" } };

export default async function SchedulePage({ params, searchParams }: PageProps<"/o/[orgId]/schedule">) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { organization, role } = await getOrganizationContext(orgId);
  const tz = organization.timezone;
  const today = todayIn(tz);
  const start = typeof sp.start === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? sp.start : today;
  const from = zonedToUtc(`${start}T00:00`, tz) ?? new Date().toISOString();
  const to = zonedToUtc(`${addDays(start, DAYS)}T00:00`, tz) ?? from;

  const [scheduled, all, bookings] = await Promise.all([listScheduledJobs(orgId, from, to), listJobs(orgId, { limit: 300 }), listBookingsBetween(orgId, from, to)]);
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });

  const entries: Entry[] = [
    ...scheduled.jobs.map((j) => ({
      kind: "job" as const,
      id: j.id,
      startsAt: j.startsAt!,
      endsAt: j.endsAt,
      title: j.title,
      sub: [j.customerName, j.address].filter(Boolean).join(" · ") || null,
      href: `/o/${orgId}/jobs/${j.id}`,
      badge: { label: JOB_STATUS_META[j.status].label, tone: JOB_STATUS_META[j.status].tone as Entry["badge"]["tone"] },
    })),
    ...bookings.map((b) => ({
      kind: "booking" as const,
      id: b.id,
      startsAt: b.startsAt,
      endsAt: b.endsAt,
      title: b.name,
      sub: b.message,
      href: `/o/${orgId}/bookings`,
      badge: { label: b.status === "confirmed" ? "Booking" : "New booking", tone: "violet" as const },
    })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const days = Array.from({ length: DAYS }, (_, i) => addDays(start, i));
  const byDay = new Map<string, Entry[]>();
  for (const e of entries) {
    // A job that started before this window shows on the first day.
    const k = e.startsAt < from ? start : dayKey.format(new Date(e.startsAt));
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const unscheduled = all.jobs.filter((j) => !j.startsAt && (j.status === "planned" || j.status === "busy"));
  const canWrite = can.writeQuotes(role);

  return (
    <>
      <PageHeader
        title="Schedule"
        description="Your jobs and bookings, day by day."
        action={canWrite && scheduled.ready ? <ButtonLink href={`/o/${orgId}/jobs/new`} size="sm"><Icon name="plus" className="h-4 w-4" /> <T>New job</T></ButtonLink> : undefined}
      />
      {!scheduled.ready ? (
        <Alert tone="info"><T>The schedule is almost ready. It switches on after the next database update.</T></Alert>
      ) : (
        <div className="max-w-2xl space-y-5">
          <div className="flex items-center justify-between gap-2">
            <ButtonLink href={`/o/${orgId}/schedule?start=${addDays(start, -DAYS)}`} variant="secondary" size="sm"><Icon name="chevronLeft" className="h-4 w-4" /> <T>Earlier</T></ButtonLink>
            {start !== today ? <ButtonLink href={`/o/${orgId}/schedule`} variant="ghost" size="sm"><T>Today</T></ButtonLink> : null}
            <ButtonLink href={`/o/${orgId}/schedule?start=${addDays(start, DAYS)}`} variant="secondary" size="sm">Later <Icon name="chevronRight" className="h-4 w-4" /></ButtonLink>
          </div>

          <ol className="space-y-3">
            {days.map((d) => {
              const items = byDay.get(d) ?? [];
              const label = d === today ? "Today" : d === addDays(today, 1) ? "Tomorrow" : dayLabel.format(new Date(`${d}T12:00:00Z`));
              return (
                <li key={d}>
                  <h2 className={items.length ? "mb-1.5 text-sm font-semibold" : "text-sm text-ink-faint"}>
                    {label}
                    {items.length ? null : <span> · free</span>}
                  </h2>
                  {items.length ? (
                    <Card className="overflow-hidden">
                      <ul className="divide-y divide-line">
                        {items.map((e) => (
                          <li key={`${e.kind}-${e.id}`}>
                            <Link href={e.href} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60">
                              <span className="w-12 shrink-0 pt-0.5 text-sm font-semibold tabular-nums">{e.startsAt < from ? "…" : time.format(new Date(e.startsAt))}</span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">{e.title}</span>
                                {e.sub ? <span className="block truncate text-sm text-ink-soft">{e.sub}</span> : null}
                              </span>
                              <Badge tone={e.badge.tone}>{e.badge.label}</Badge>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ) : null}
                </li>
              );
            })}
          </ol>

          {unscheduled.length ? (
            <section>
              <h2 className="mb-1.5 text-sm font-semibold"><T>Not scheduled yet</T></h2>
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {unscheduled.map((j) => (
                    <li key={j.id}>
                      <Link href={`/o/${orgId}/jobs/${j.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/60">
                        <span className="min-w-0 truncate font-medium">{j.title}</span>
                        <span className="shrink-0 text-sm text-brand-700"><T>Pick a day</T></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
