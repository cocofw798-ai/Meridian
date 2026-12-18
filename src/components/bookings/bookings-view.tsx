import Link from "next/link";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";
import { whatsappUrl } from "@/lib/whatsapp";
import { setBookingStatus } from "@/modules/business-page/actions";
import { dayKey, startsIn, type BookingsOverview } from "@/modules/business-page/bookings-list";
import type { Booking } from "@/modules/business-page/queries";
import { buildSms, localeForTimeZone } from "@/modules/sending/messages";

export type BookingsViewData = {
  orgId: string;
  business: string;
  timeZone: string;
  now: number;
  overview: BookingsOverview;
  canWrite: boolean;
  settingsHref: string;
};

function fmt(timeZone: string) {
  return {
    time: new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }),
    day: new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" }),
    month: new Intl.DateTimeFormat("en", { timeZone, month: "short" }),
    date: new Intl.DateTimeFormat("en", { timeZone, day: "numeric" }),
  };
}

function inLabel(minutes: number) {
  if (minutes <= 0) return <T>Now</T>;
  if (minutes < 60) return <T vars={{ n: minutes }}>{"In {n} min"}</T>;
  const h = Math.round(minutes / 60);
  return <T vars={{ n: h }}>{"In {n} h"}</T>;
}

function StatusForm({ orgId, id, status, children, variant, pending }: { orgId: string; id: string; status: "confirmed" | "cancelled"; children: React.ReactNode; variant?: "primary" | "secondary" | "ghost"; pending: string }) {
  return (
    <ActionForm action={setBookingStatus} hideSuccess className="contents">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="bookingId" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton size="md" variant={variant} className="min-h-10" pendingLabel={pending}>
        {children}
      </SubmitButton>
      <InlineFormMessage />
    </ActionForm>
  );
}

function confirmText(b: Booking, d: BookingsViewData) {
  return buildSms({
    kind: { type: "booking", startsAt: b.startsAt },
    business: d.business,
    customerName: b.name,
    url: null,
    timeZone: d.timeZone,
    locale: localeForTimeZone(d.timeZone),
  });
}

function Request({ b, d, index }: { b: Booking; d: BookingsViewData; index: number }) {
  const f = fmt(d.timeZone);
  const soon = startsIn(b.startsAt, d.now);
  return (
    <li className="animate-enter rounded-2xl border border-saffron-200 bg-surface p-4 shadow-card" style={stagger(index + 1)}>
      <div className="flex items-start gap-3">
        <Avatar name={b.name} />
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{b.name}</p>
          <p className="text-sm text-ink-soft">
            {f.day.format(new Date(b.startsAt))}, {f.time.format(new Date(b.startsAt))}–{f.time.format(new Date(b.endsAt))}
            {soon ? <span className="ml-1.5 font-medium text-saffron-700">· {inLabel(soon.minutes)}</span> : null}
          </p>
          {b.message ? <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm whitespace-pre-wrap break-words">{b.message}</p> : null}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {d.canWrite ? (
          <>
            <StatusForm orgId={d.orgId} id={b.id} status="confirmed" pending="Confirming…">
              <Icon name="check" className="h-4 w-4" /> <T>Confirm</T>
            </StatusForm>
            <StatusForm orgId={d.orgId} id={b.id} status="cancelled" variant="secondary" pending="Declining…">
              <Icon name="x" className="h-4 w-4" /> <T>Decline</T>
            </StatusForm>
          </>
        ) : null}
        {b.phone ? (
          <a
            href={whatsappUrl(b.phone, confirmText(b, d))}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-brand-700 hover:bg-brand-50"
          >
            <Icon name="message" className="h-4 w-4" /> <T>Message them</T>
          </a>
        ) : null}
        {b.phone ? (
          <a href={`tel:${b.phone}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
            <Icon name="phone" className="h-4 w-4" /> <T>Call</T>
          </a>
        ) : null}
      </div>
    </li>
  );
}

function Row({ b, d }: { b: Booking; d: BookingsViewData }) {
  const f = fmt(d.timeZone);
  const soon = startsIn(b.startsAt, d.now);
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
      <span className="w-14 shrink-0 text-sm font-semibold tabular-nums">
        {f.time.format(new Date(b.startsAt))}
        <span className="block text-xs font-normal text-ink-faint">{f.time.format(new Date(b.endsAt))}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{b.name}</span>
        <span className="block truncate text-sm text-ink-soft">
          {soon && soon.minutes < 180 ? <span className="font-medium text-brand-700">{inLabel(soon.minutes)} · </span> : null}
          {b.message ?? b.phone ?? b.email ?? ""}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {b.phone ? (
          <a href={`tel:${b.phone}`} aria-label={`Call ${b.name}`} className="grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-muted hover:text-ink">
            <Icon name="phone" className="h-4 w-4" />
          </a>
        ) : null}
        {b.leadId ? (
          <Link href={`/o/${d.orgId}/leads/${b.leadId}`} aria-label="Open lead" className="grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-muted hover:text-ink">
            <Icon name="chevronRight" className="h-4 w-4" />
          </Link>
        ) : null}
      </span>
    </li>
  );
}

/** The next seven days as small bars: how full each day is. */
function WeekStrip({ d }: { d: BookingsViewData }) {
  const wd = new Intl.DateTimeFormat("en", { timeZone: d.timeZone, weekday: "short" });
  const all = [...d.overview.requests, ...d.overview.days.flatMap((g) => g.items)];
  const days = Array.from({ length: 7 }, (_, i) => {
    const iso = new Date(d.now + i * 86_400_000).toISOString();
    const key = dayKey(iso, d.timeZone);
    const items = all.filter((b) => dayKey(b.startsAt, d.timeZone) === key);
    return { key, label: wd.format(new Date(iso)), n: items.length, asked: items.some((b) => b.status === "requested") };
  });
  const max = Math.max(1, ...days.map((x) => x.n));
  return (
    <ol className="relative mt-4 grid grid-cols-7 gap-2" aria-label="Next 7 days">
      {days.map((x, i) => (
        <li key={x.key} className="flex flex-col items-center gap-1.5">
          <span className="flex h-14 w-full items-end justify-center rounded-lg bg-white/5">
            <span
              className={cn("animate-grow-y w-full rounded-lg", x.n ? (x.asked ? "bg-amber-400/80" : "bg-brand-400") : "bg-transparent")}
              style={{ height: `${(x.n / max) * 100}%`, ...stagger(i) }}
            />
          </span>
          <span className={cn("text-[11px] font-medium", i === 0 ? "text-white" : "text-chrome-soft")}>
            {i === 0 ? <T>Today</T> : x.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Bookings: the next one up top, requests to answer first, then the days ahead. */
export function BookingsView({ d }: { d: BookingsViewData }) {
  const o = d.overview;
  const f = fmt(d.timeZone);
  const today = dayKey(new Date(d.now).toISOString(), d.timeZone);
  const tomorrow = dayKey(new Date(d.now + 86_400_000).toISOString(), d.timeZone);
  const heading = (key: string, iso: string) => (key === today ? "Today" : key === tomorrow ? "Tomorrow" : f.day.format(new Date(iso)));
  const next = o.next;
  const soon = next ? startsIn(next.startsAt, d.now) : null;

  return (
    <>
      <div className="mb-5 grid gap-3 lg:grid-cols-3">
        <section className="animate-enter relative overflow-hidden rounded-3xl hero-panel bg-chrome p-5 text-white shadow-glow sm:p-6 lg:col-span-2" style={stagger(0)}>
          <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>Next up</T></p>
          {next ? (
            <div className="relative mt-2 flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white/10 leading-none ring-1 ring-white/15">
                <span className="text-[11px] font-semibold text-chrome-soft uppercase">{f.month.format(new Date(next.startsAt))}</span>
                <span className="mt-1 font-display text-2xl">{f.date.format(new Date(next.startsAt))}</span>
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-3xl tracking-tight sm:text-4xl">{next.name}</p>
                <p className="mt-1 text-sm text-chrome-soft">
                  <T>{heading(dayKey(next.startsAt, d.timeZone), next.startsAt)}</T>, {f.time.format(new Date(next.startsAt))}
                  {soon ? <span className="ml-1.5 font-semibold text-emerald-300">· {inLabel(soon.minutes)}</span> : null}
                </p>
              </div>
            </div>
          ) : (
            <p className="relative mt-2 font-display text-3xl tracking-tight"><T>Nothing booked yet</T></p>
          )}
          <p className="relative mt-5 text-sm text-chrome-soft">
            <T vars={{ t: o.todayCount, w: o.weekCount }}>{"{t} today · {w} in the next 7 days"}</T>
          </p>
          <WeekStrip d={d} />
        </section>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <li className="animate-enter flex flex-col justify-between gap-3 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5" style={stagger(1)}>
            <span className={cn("grid h-9 w-9 place-items-center rounded-xl", o.requests.length ? "bg-saffron-50 text-saffron-700" : "bg-muted text-ink-soft")}>
              <Icon name="bell" className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-tight tabular-nums">{o.requests.length}</span>
              <span className="block text-xs text-ink-faint"><T>To answer</T></span>
            </span>
          </li>
          <li className="animate-enter flex flex-col justify-between gap-3 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5" style={stagger(2)}>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-muted text-ink-soft">
              <Icon name="calendar" className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-tight tabular-nums">{o.weekCount}</span>
              <span className="block text-xs text-ink-faint"><T>This week</T></span>
            </span>
          </li>
        </ul>
      </div>

      <div className="max-w-3xl space-y-6">
        {o.requests.length ? (
          <section>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-saffron-400" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-saffron-500" />
              </span>
              <T>Answer these first</T>
            </h2>
            <ul className="space-y-3">
              {o.requests.map((b, i) => (
                <Request key={b.id} b={b} d={d} index={i} />
              ))}
            </ul>
          </section>
        ) : null}

        {o.days.length ? (
          o.days.map((g, i) => (
            <section key={g.key} className="animate-enter" style={stagger(i + 2)}>
              <h2 className="mb-2 flex items-baseline justify-between text-sm font-semibold text-ink-soft">
                <T>{heading(g.key, g.startsAt)}</T>
                <span className="text-xs font-normal text-ink-faint">
                  <T vars={{ n: g.items.length }}>{g.items.length === 1 ? "{n} booking" : "{n} bookings"}</T>
                </span>
              </h2>
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line/70">
                  {g.items.map((b) => (
                    <Row key={b.id} b={b} d={d} />
                  ))}
                </ul>
              </Card>
            </section>
          ))
        ) : !o.requests.length ? (
          <Card className="p-6 text-center">
            <p className="font-medium"><T>Nothing coming up</T></p>
            <p className="mt-1 text-sm text-ink-soft"><T>Share your page so customers can pick a time.</T></p>
            <ButtonLink href={d.settingsHref} variant="secondary" className="mt-4"><T>Booking settings</T></ButtonLink>
          </Card>
        ) : null}

        {o.past.length ? (
          <details className="group">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-ink-soft [&::-webkit-details-marker]:hidden">
              <Icon name="chevronRight" className="h-4 w-4 transition-transform group-open:rotate-90" />
              <T vars={{ n: o.past.length }}>{"Earlier and cancelled ({n})"}</T>
            </summary>
            <Card className="mt-2 overflow-hidden">
              <ul className="divide-y divide-line/70">
                {o.past.map((b) => (
                  <li key={b.id} className={cn("flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5", b.status === "cancelled" && "opacity-60")}>
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{b.name}</span>{" "}
                      <span className="text-ink-soft">
                        · {f.day.format(new Date(b.startsAt))}, {f.time.format(new Date(b.startsAt))}
                      </span>
                    </span>
                    <Badge tone={b.status === "cancelled" ? "neutral" : b.status === "confirmed" ? "green" : "amber"}>
                      {b.status === "cancelled" ? "Cancelled" : b.status === "confirmed" ? "Done" : "Not answered"}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          </details>
        ) : null}
      </div>
    </>
  );
}
