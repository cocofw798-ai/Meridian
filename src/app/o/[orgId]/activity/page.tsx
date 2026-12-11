import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { type ActivityEntry, listActivity, parseActivityCursor } from "@/modules/activity/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { getPlanInfo } from "@/modules/billing/queries";

export const metadata: Metadata = { title: "Activity" };

function dayKey(iso: string, timeZone: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone });
}

/** Today's and yesterday's date in the organization's time zone. */
function recentDays(timeZone: string) {
  const now = new Date();
  return {
    today: dayKey(now.toISOString(), timeZone),
    yesterday: dayKey(new Date(now.getTime() - 86_400_000).toISOString(), timeZone),
  };
}

function dayLabel(key: string, today: string, yesterday: string) {
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

function Row({ e, timeZone }: { e: ActivityEntry; timeZone: string }) {
  const time = new Date(e.at).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", timeZone });
  const body = (
    <>
      {e.byCustomer ? (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
          <Icon name="customers" className="h-4 w-4" />
        </span>
      ) : (
        <Avatar name={e.who} />
      )}
      <span className="min-w-0 flex-1 text-[15px] leading-snug">
        <span className="font-medium">{e.who}</span> <span className="text-ink-soft">{e.what}</span>
      </span>
      <span className="shrink-0 text-xs text-ink-faint tabular-nums">{time}</span>
    </>
  );
  return (
    <li>
      {e.href ? (
        <Link href={e.href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 sm:px-5">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">{body}</div>
      )}
    </li>
  );
}

export default async function ActivityPage({ params, searchParams }: PageProps<"/o/[orgId]/activity">) {
  const { orgId } = await params;
  const { before } = await searchParams;
  const { role, organization } = await getOrganizationContext(orgId);
  if (!can.viewActivity(role)) notFound();
  const plan = await getPlanInfo(orgId);
  // Before the plans migration everything stays open.
  if (plan.ready && plan.plan !== "team") {
    return (
      <>
        <Link href={`/o/${orgId}/settings`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
          <Icon name="chevronLeft" className="h-4 w-4" /> <T>Settings</T>
        </Link>
        <PageHeader title="Activity" description="Who did what, and when." />
        <UpgradeNote orgId={orgId} plan="team" title="See everything your team does">
          <T>Team keeps a log of every quote sent, invoice paid and change made, with who did it and when. It&rsquo;s being recorded already, so
          it&rsquo;s all there when you upgrade.</T>
        </UpgradeNote>
      </>
    );
  }
  const { entries, more } = await listActivity(orgId, parseActivityCursor(before));

  const tz = organization.timezone;
  const { today, yesterday } = recentDays(tz);
  const days: { key: string; items: ActivityEntry[] }[] = [];
  for (const e of entries) {
    const key = dayKey(e.at, tz);
    if (days.at(-1)?.key !== key) days.push({ key, items: [] });
    days.at(-1)!.items.push(e);
  }

  return (
    <>
      <Link href={`/o/${orgId}/settings`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Settings</T>
      </Link>
      <PageHeader title="Activity" description="Who did what, and when. Only owners and admins see this." />

      {entries.length === 0 ? (
        <Card>
          <EmptyState icon="list" title="Nothing yet" description="Quotes sent, invoices paid and changes by your team will show up here." />
        </Card>
      ) : (
        <div className="space-y-5">
          {days.map((d) => (
            <section key={d.key}>
              <h2 className="mb-2 px-1 text-xs font-medium tracking-[0.12em] text-ink-faint uppercase">{dayLabel(d.key, today, yesterday)}</h2>
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line/70">
                  {d.items.map((e) => (
                    <Row key={e.id} e={e} timeZone={tz} />
                  ))}
                </ul>
              </Card>
            </section>
          ))}
          {more ? (
            <Link
              href={`/o/${orgId}/activity?before=${encodeURIComponent(more)}`}
              className="flex min-h-11 items-center justify-center rounded-xl text-sm font-medium text-ink-soft hover:bg-muted hover:text-ink"
            >
              <T>Show older</T>
            </Link>
          ) : null}
        </div>
      )}
    </>
  );
}
