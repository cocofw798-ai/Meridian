import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { setBookingStatus } from "@/modules/business-page/actions";
import { type Booking, listBookings } from "@/modules/business-page/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Bookings" };

const STATUS: Record<Booking["status"], { label: string; tone: BadgeTone }> = {
  requested: { label: "New", tone: "amber" },
  confirmed: { label: "Confirmed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

function dayKey(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function splitByNow(bookings: Booking[], timeZone: string) {
  const now = new Date();
  const today = dayKey(now.toISOString(), timeZone);
  const tomorrow = dayKey(new Date(now.getTime() + 86400000).toISOString(), timeZone);
  const upcoming = bookings.filter((b) => new Date(b.endsAt) >= now);
  const past = bookings.filter((b) => new Date(b.endsAt) < now).reverse();
  return { upcoming, past, today, tomorrow };
}

function groupByDay(bookings: Booking[], timeZone: string) {
  const groups: Array<{ key: string; items: Booking[] }> = [];
  for (const b of bookings) {
    const key = dayKey(b.startsAt, timeZone);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(b);
    else groups.push({ key, items: [b] });
  }
  return groups;
}

export default async function BookingsPage({ params }: PageProps<"/o/[orgId]/bookings">) {
  const { orgId } = await params;
  const { organization, role } = await getOrganizationContext(orgId);
  const tz = organization.timezone;
  const canWrite = can.writeQuotes(role);
  const { ready, bookings } = await listBookings(orgId);

  const time = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long", day: "numeric", month: "long" });
  const { upcoming, past, today, tomorrow } = splitByNow(bookings, tz);
  const heading = (key: string, iso: string) => (key === today ? "Today" : key === tomorrow ? "Tomorrow" : dayLabel.format(new Date(iso)));

  const row = (b: Booking) => {
    const meta = STATUS[b.status];
    return (
      <li key={b.id} className={b.status === "cancelled" ? "px-4 py-3.5 opacity-60 sm:px-5" : "px-4 py-3.5 sm:px-5"}>
        <div className="flex items-start gap-3">
          <span className="w-[4.5rem] shrink-0 pt-0.5 text-sm font-semibold tabular-nums">
            {time.format(new Date(b.startsAt))}
            <span className="block text-xs font-normal text-ink-faint">to {time.format(new Date(b.endsAt))}</span>
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium break-words">{b.name}</span>
              <Badge tone={meta.tone} dot>{meta.label}</Badge>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {b.phone ? (
                <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 text-brand-700"><Icon name="phone" className="h-4 w-4" />{b.phone}</a>
              ) : null}
              {b.email ? (
                <a href={`mailto:${b.email}`} className="inline-flex min-w-0 items-center gap-1 break-all text-brand-700"><Icon name="mail" className="h-4 w-4 shrink-0" />{b.email}</a>
              ) : null}
              {b.leadId ? (
                <Link href={`/o/${orgId}/leads/${b.leadId}`} className="inline-flex items-center gap-1 text-ink-soft hover:text-ink"><Icon name="leads" className="h-4 w-4" /><T>Lead</T></Link>
              ) : null}
            </div>
            {b.message ? <p className="text-sm whitespace-pre-wrap break-words text-ink-soft">{b.message}</p> : null}
            {canWrite && b.status !== "cancelled" ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {b.status === "requested" ? (
                  <ActionForm action={setBookingStatus} hideSuccess>
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="bookingId" value={b.id} />
                    <input type="hidden" name="status" value="confirmed" />
                    <SubmitButton size="sm" pendingLabel="Confirming…"><Icon name="check" className="h-4 w-4" /> <T>Confirm</T></SubmitButton>
                    <InlineFormMessage />
                  </ActionForm>
                ) : null}
                <ActionForm action={setBookingStatus} hideSuccess>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="bookingId" value={b.id} />
                  <input type="hidden" name="status" value="cancelled" />
                  <SubmitButton size="sm" variant="ghost" className="text-red-700" pendingLabel="Cancelling…"><Icon name="x" className="h-4 w-4" /> <T>Cancel</T></SubmitButton>
                  <InlineFormMessage />
                </ActionForm>
              </div>
            ) : null}
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Times customers booked on your page. Call or message them to confirm."
        action={
          <ButtonLink href={`/o/${orgId}/website#booking`} variant="secondary" size="sm">
            <Icon name="settings" className="h-4 w-4" /> <T>Booking settings</T>
          </ButtonLink>
        }
      />
      {!ready ? (
        <Alert tone="info"><T>Online booking is almost ready. It switches on after the next database update.</T></Alert>
      ) : upcoming.length === 0 && past.length === 0 ? (
        <EmptyState
          icon="clock"
          title="No bookings yet"
          description="Turn on online booking and share your page. Bookings show up here and as new leads."
          action={<ButtonLink href={`/o/${orgId}/website#booking`}><T>Set up booking</T></ButtonLink>}
        />
      ) : (
        <div className="max-w-2xl space-y-6">
          {upcoming.length ? (
            groupByDay(upcoming, tz).map((g) => (
              <section key={g.key}>
                <h2 className="mb-2 text-sm font-semibold text-ink-soft">{heading(g.key, g.items[0].startsAt)}</h2>
                <Card className="overflow-hidden">
                  <ul className="divide-y divide-line">{g.items.map(row)}</ul>
                </Card>
              </section>
            ))
          ) : (
            <p className="text-sm text-ink-soft"><T>Nothing coming up.</T></p>
          )}
          {past.length ? (
            <details className="group">
              <summary className="cursor-pointer text-sm font-semibold text-ink-soft">Earlier ({past.length})</summary>
              <Card className="mt-2 overflow-hidden">
                <ul className="divide-y divide-line">
                  {past.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                      <span className="min-w-0 truncate">
                        <span className="font-medium">{b.name}</span>{" "}
                        <span className="text-ink-soft">· {dayLabel.format(new Date(b.startsAt))}, {time.format(new Date(b.startsAt))}</span>
                      </span>
                      <Badge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            </details>
          ) : null}
        </div>
      )}
    </>
  );
}
