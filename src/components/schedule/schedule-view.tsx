import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { addDays, addMonths, mondayOf, monthGrid } from "@/lib/cal";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";
import { ViewToggle } from "./view-toggle";

export type CalTone = "planned" | "busy" | "done" | "invoiced" | "booking";

export type CalEntry = {
  id: string;
  kind: "job" | "booking";
  /** Local "YYYY-MM-DD". */
  day: string;
  /** Minutes after local midnight. */
  startMin: number;
  endMin: number;
  title: string;
  customer: string | null;
  href: string;
  tone: CalTone;
  assignee: string | null;
};

export type ScheduleData = {
  basePath: string;
  view: "month" | "week";
  /** Any day in the month or week shown. */
  anchor: string;
  today: string;
  nowMinute: number;
  entries: CalEntry[];
  /** Today's entries, whatever is filtered. */
  todayEntries: CalEntry[];
  unscheduled: Array<{ id: string; title: string; href: string }>;
  people: Array<{ id: string; name: string }>;
  who: string | null;
  kind: "all" | "job" | "booking";
  weekCount: number;
  newHref: string | null;
  locale?: string;
};

export const TONE: Record<CalTone, { label: string; dot: string; chip: string; block: string }> = {
  planned: { label: "Planned", dot: "bg-sky-500", chip: "bg-sky-50 text-sky-950", block: "bg-sky-50 border-sky-500 text-sky-950" },
  busy: { label: "Busy", dot: "bg-amber-500", chip: "bg-amber-50 text-amber-950", block: "bg-amber-50 border-amber-500 text-amber-950" },
  done: { label: "Done", dot: "bg-brand-500", chip: "bg-brand-50 text-brand-950", block: "bg-brand-50 border-brand-500 text-brand-950" },
  invoiced: { label: "Invoiced", dot: "bg-zinc-400", chip: "bg-muted text-ink-soft", block: "bg-muted border-zinc-400 text-ink-soft" },
  booking: { label: "Booking", dot: "bg-violet-500", chip: "bg-violet-50 text-violet-950", block: "bg-violet-50 border-violet-500 text-violet-950" },
};

const HOUR = 52;

function clock(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/** Side-by-side columns for entries that overlap in time. */
function lanes(items: CalEntry[]): Array<{ e: CalEntry; lane: number; of: number }> {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out: Array<{ e: CalEntry; lane: number; of: number }> = [];
  let cluster: Array<{ e: CalEntry; lane: number; of: number }> = [];
  let clusterEnd = -1;
  const flush = () => {
    const of = Math.max(1, ...cluster.map((c) => c.lane + 1));
    cluster.forEach((c) => out.push({ ...c, of }));
    cluster = [];
  };
  for (const e of sorted) {
    if (e.startMin >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    const used = new Set(cluster.filter((c) => c.e.endMin > e.startMin).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ e, lane, of: 1 });
    clusterEnd = Math.max(clusterEnd, e.endMin);
  }
  flush();
  return out;
}

/** The schedule: month or week, filters, and today's list on the side. */
export function ScheduleView({ d }: { d: ScheduleData }) {
  const loc = d.locale ?? "en-GB";
  const q = (over: Partial<{ view: string; date: string; who: string | null; kind: string }>) => {
    const p = new URLSearchParams();
    const view = over.view ?? d.view;
    const who = over.who === undefined ? d.who : over.who;
    const kind = over.kind ?? d.kind;
    if (view !== "month") p.set("view", view);
    const date = over.date ?? d.anchor;
    if (date !== d.today) p.set("date", date);
    if (who) p.set("who", who);
    if (kind !== "all") p.set("kind", kind);
    const s = p.toString();
    return s ? `${d.basePath}?${s}` : d.basePath;
  };
  const dayName = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString(loc, { ...opts, timeZone: "UTC" });

  const week0 = mondayOf(d.anchor);
  const title =
    d.view === "month"
      ? dayName(d.anchor, { month: "long", year: "numeric" })
      : `${dayName(week0, { day: "numeric", month: "short" })} – ${dayName(addDays(week0, 6), { day: "numeric", month: "short", year: "numeric" })}`;
  const prev = d.view === "month" ? addMonths(d.anchor, -1) : addDays(week0, -7);
  const next = d.view === "month" ? addMonths(d.anchor, 1) : addDays(week0, 7);
  const byDay = new Map<string, CalEntry[]>();
  for (const e of d.entries) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const doneToday = d.todayEntries.filter((e) => e.tone === "done" || e.tone === "invoiced").length;

  return (
    <div className="space-y-4">
      {/* Numbers */}
      <ul className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
        {[
          { icon: "calendar" as const, n: d.todayEntries.length, label: "Today" },
          { icon: "clock" as const, n: d.weekCount, label: "This week" },
          { icon: "briefcase" as const, n: d.unscheduled.length, label: "Not scheduled yet" },
        ].map((s, i) => (
          <li key={s.label} className="animate-enter flex min-w-40 shrink-0 snap-start items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-card sm:min-w-0" style={stagger(i)}>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-muted text-ink-soft">
              <Icon name={s.icon} className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block font-display text-xl leading-tight tabular-nums">{s.n}</span>
              <span className="block text-xs text-ink-faint"><T>{s.label}</T></span>
            </span>
          </li>
        ))}
      </ul>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2" data-demo-allow>
        {d.people.length > 1 ? (
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <FilterChip href={q({ who: null })} on={!d.who}><T>Everyone</T></FilterChip>
            {d.people.map((p) => (
              <FilterChip key={p.id} href={q({ who: p.id })} on={d.who === p.id}>
                <span className="grid h-5 w-5 place-items-center rounded-full bg-ink/10 text-[9px] font-bold">{initials(p.name)}</span>
                {p.name.split(" ")[0]}
              </FilterChip>
            ))}
          </div>
        ) : null}
        <div className="flex gap-1.5">
          <FilterChip href={q({ kind: "all" })} on={d.kind === "all"}><T>All</T></FilterChip>
          <FilterChip href={q({ kind: "job" })} on={d.kind === "job"}><span className="h-2 w-2 rounded-full bg-sky-500" /><T>Jobs</T></FilterChip>
          <FilterChip href={q({ kind: "booking" })} on={d.kind === "booking"}><span className="h-2 w-2 rounded-full bg-violet-500" /><T>Bookings</T></FilterChip>
        </div>
        {d.newHref ? (
          <ButtonLink href={d.newHref} size="sm" className="ml-auto">
            <Icon name="plus" className="h-4 w-4" /> <T>New job</T>
          </ButtonLink>
        ) : null}
      </div>

      <div className={cn("grid gap-4", d.view === "month" ? "xl:grid-cols-[minmax(0,1fr)_300px]" : "2xl:grid-cols-[minmax(0,1fr)_300px]")}>
        {/* Calendar */}
        <section className="animate-enter min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-card" style={stagger(1)}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <h2 className="font-display text-lg first-letter:uppercase">{title}</h2>
            <div className="flex items-center gap-2" data-demo-allow>
              <Link href={q({ date: prev })} scroll={false} aria-label="Earlier" className="grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-muted">
                <Icon name="chevronLeft" className="h-4 w-4" />
              </Link>
              <Link href={q({ date: d.today })} scroll={false} className="rounded-full border border-line px-3 py-1.5 text-sm font-medium hover:bg-muted">
                <T>Today</T>
              </Link>
              <Link href={q({ date: next })} scroll={false} aria-label="Later" className="grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-muted">
                <Icon name="chevronRight" className="h-4 w-4" />
              </Link>
              <ViewToggle view={d.view} monthHref={q({ view: "month" })} weekHref={q({ view: "week" })} />
            </div>
          </header>
          {d.view === "month" ? <MonthGrid d={d} byDay={byDay} q={q} dayName={dayName} /> : <WeekGrid d={d} week0={week0} byDay={byDay} dayName={dayName} />}
          <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-ink-soft sm:px-5">
            {(Object.keys(TONE) as CalTone[]).map((k) => (
              <span key={k} className="flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-full", TONE[k].dot)} /><T>{TONE[k].label}</T></span>
            ))}
          </p>
        </section>

        {/* Today */}
        <aside className={cn("grid content-start items-start gap-4 lg:grid-cols-2", d.view === "month" ? "xl:grid-cols-1" : "2xl:grid-cols-1")}>
          <section className="animate-enter rounded-2xl border border-line bg-surface shadow-card" style={stagger(2)}>
            <header className="flex items-start justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <h2 className="text-[15px] font-semibold"><T>Today</T></h2>
                <p className="text-xs text-ink-faint first-letter:uppercase">
                  {dayName(d.today, { weekday: "long", day: "numeric", month: "short" })}
                  {d.todayEntries.length ? <> · <T vars={{ done: doneToday, total: d.todayEntries.length }}>{"{done} of {total} done"}</T></> : null}
                </p>
              </div>
              {d.newHref ? (
                <Link href={d.newHref} aria-label="New job" className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft hover:bg-muted">
                  <Icon name="plus" className="h-4 w-4" />
                </Link>
              ) : null}
            </header>
            {d.todayEntries.length === 0 ? (
              <p className="px-4 py-5 text-sm text-ink-soft"><T>Nothing planned today.</T></p>
            ) : (
              <ul className="space-y-2 p-3">
                {d.todayEntries.map((e, i) => {
                  const done = e.tone === "done" || e.tone === "invoiced";
                  return (
                    <li key={`${e.kind}-${e.id}`} className="animate-enter" style={stagger(i + 3)}>
                      <Link href={e.href} className="lift flex items-start gap-3 rounded-xl border border-line bg-surface p-3 hover:bg-muted/50">
                        <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border", done ? "border-brand-500 bg-brand-500 text-white" : "border-line")}>
                          {done ? <Icon name="check" className="h-3 w-3" strokeWidth={3} /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block truncate text-sm font-medium", done && "text-ink-faint line-through")}>{e.title}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-faint">
                            <span className="tabular-nums">{clock(e.startMin)}</span>
                            <span className={cn("h-1.5 w-1.5 rounded-full", TONE[e.tone].dot)} />
                            <T>{e.kind === "booking" ? "Booking" : TONE[e.tone].label}</T>
                          </span>
                          {e.customer ? <span className="block truncate text-xs text-ink-soft">{e.customer}</span> : null}
                        </span>
                        {e.assignee ? <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink/10 text-[10px] font-bold" title={e.assignee}>{initials(e.assignee)}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {d.unscheduled.length ? (
            <section className="animate-enter rounded-2xl border border-line bg-surface shadow-card" style={stagger(3)}>
              <header className="flex items-center gap-2 border-b border-line px-4 py-3">
                <h2 className="text-[15px] font-semibold"><T>Not scheduled yet</T></h2>
                <span className="rounded-full bg-muted px-2 text-xs font-semibold tabular-nums">{d.unscheduled.length}</span>
              </header>
              <ul className="divide-y divide-line">
                {d.unscheduled.slice(0, 6).map((j) => (
                  <li key={j.id}>
                    <Link href={j.href} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted/60">
                      <span className="min-w-0 truncate font-medium">{j.title}</span>
                      <span className="shrink-0 text-xs font-semibold text-brand-700"><T>Pick a day</T></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function FilterChip({ href, on, children }: { href: string; on: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "true" : undefined}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors",
        on ? "bg-ink text-surface ring-ink" : "bg-surface text-ink-soft ring-line hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}

type Q = (over: Partial<{ view: string; date: string; who: string | null; kind: string }>) => string;
type DayName = (day: string, opts: Intl.DateTimeFormatOptions) => string;

function MonthGrid({ d, byDay, q, dayName }: { d: ScheduleData; byDay: Map<string, CalEntry[]>; q: Q; dayName: DayName }) {
  const days = monthGrid(d.anchor);
  const month = d.anchor.slice(0, 7);
  return (
    <div>
      <ol className="grid grid-cols-7 border-b border-line bg-muted/40 text-center text-[11px] font-medium text-ink-faint">
        {days.slice(0, 7).map((day) => (
          <li key={day} className="py-2">
            <span className="sm:hidden">{dayName(day, { weekday: "narrow" })}</span>
            <span className="hidden sm:inline">{dayName(day, { weekday: "short" })}</span>
          </li>
        ))}
      </ol>
      <ol className="grid grid-cols-7 gap-px bg-line">
        {days.map((day, i) => {
          const items = byDay.get(day) ?? [];
          const isToday = day === d.today;
          const inMonth = day.slice(0, 7) === month;
          return (
            <li key={day} className={cn("cal-cell relative min-h-16 bg-surface sm:min-h-28", !inMonth && "bg-canvas")} style={{ "--i": Math.min(i, 30) } as CSSProperties}>
              <Link href={q({ view: "week", date: day })} scroll={false} className="absolute inset-0" aria-label={dayName(day, { weekday: "long", day: "numeric", month: "long" })} data-demo-allow />
              <div className="pointer-events-none relative p-1.5 sm:p-2">
                <span
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full text-xs tabular-nums",
                    isToday ? "bg-ink font-semibold text-surface shadow-[0_0_0_3px_rgb(16_185_129_/_.35)]" : inMonth ? "font-medium text-ink" : "text-ink-faint",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                {/* Phones: dots. Larger screens: the first entries. */}
                {items.length ? (
                  <span className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                    {items.slice(0, 4).map((e) => <span key={`${e.kind}-${e.id}`} className={cn("h-1.5 w-1.5 rounded-full", TONE[e.tone].dot)} />)}
                  </span>
                ) : null}
                <ul className="mt-1.5 hidden space-y-1 sm:block">
                  {items.slice(0, 2).map((e) => (
                    <li key={`${e.kind}-${e.id}`}>
                      <Link href={e.href} className={cn("pointer-events-auto flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium", TONE[e.tone].chip)}>
                        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", TONE[e.tone].dot)} />
                        <span className="hidden tabular-nums opacity-70 2xl:inline">{clock(e.startMin)}</span>
                        <span className="truncate">{e.title}</span>
                      </Link>
                    </li>
                  ))}
                  {items.length > 2 ? (
                    <li className="px-1.5 text-[11px] text-ink-faint"><T vars={{ n: items.length - 2 }}>{"+{n} more"}</T></li>
                  ) : null}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function WeekGrid({ d, week0, byDay, dayName }: { d: ScheduleData; week0: string; byDay: Map<string, CalEntry[]>; dayName: DayName }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(week0, i));
  const inWeek = days.flatMap((day) => byDay.get(day) ?? []);
  const firstH = Math.min(7, ...inWeek.map((e) => Math.floor(e.startMin / 60)));
  const lastH = Math.max(19, ...inWeek.map((e) => Math.ceil(Math.min(e.endMin, 24 * 60) / 60)));
  const hours = Array.from({ length: lastH - firstH }, (_, i) => firstH + i);
  const nowTop = ((d.nowMinute - firstH * 60) / 60) * HOUR;
  const showNow = days.includes(d.today) && d.nowMinute >= firstH * 60 && d.nowMinute <= lastH * 60;

  return (
    <>
      {/* Phones: a list per day */}
      <ol className="divide-y divide-line md:hidden">
        {days.map((day) => {
          const items = (byDay.get(day) ?? []).sort((a, b) => a.startMin - b.startMin);
          const isToday = day === d.today;
          return (
            <li key={day} className="flex gap-3 px-4 py-3">
              <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl text-center leading-none", isToday ? "bg-ink text-surface" : "bg-muted")}>
                <span>
                  <span className="block text-[10px] uppercase opacity-70">{dayName(day, { weekday: "short" })}</span>
                  <span className="block text-sm font-semibold tabular-nums">{Number(day.slice(8))}</span>
                </span>
              </span>
              {items.length === 0 ? (
                <span className="self-center text-sm text-ink-faint"><T>Free</T></span>
              ) : (
                <ul className="min-w-0 flex-1 space-y-1.5">
                  {items.map((e, i) => (
                    <li key={`${e.kind}-${e.id}`} className="animate-enter" style={stagger(i)}>
                      <Link href={e.href} className={cn("block rounded-lg border-l-[3px] px-2.5 py-1.5", TONE[e.tone].block)}>
                        <span className="block truncate text-sm font-semibold">{e.title}</span>
                        <span className="block truncate text-xs opacity-75">
                          {clock(e.startMin)}–{clock(e.endMin)}
                          {e.customer ? ` · ${e.customer}` : ""}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>

      {/* Larger screens: a time grid */}
      <div className="hidden md:block">
        <ol className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-line">
          <li />
          {days.map((day) => {
            const isToday = day === d.today;
            return (
              <li key={day} className="py-2 text-center">
                <span className="block text-[11px] text-ink-faint">{dayName(day, { weekday: "short" })}</span>
                <span className={cn("mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-semibold tabular-nums", isToday && "bg-ink text-surface shadow-[0_0_0_3px_rgb(16_185_129_/_.35)]")}>
                  {Number(day.slice(8))}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="relative grid max-h-[640px] grid-cols-[52px_repeat(7,minmax(0,1fr))] overflow-y-auto">
          <div>
            {hours.map((h) => (
              <div key={h} className="relative text-right text-[10px] text-ink-faint tabular-nums" style={{ height: HOUR }}>
                <span className="absolute -top-1.5 right-2">{h > firstH ? `${String(h).padStart(2, "0")}:00` : ""}</span>
              </div>
            ))}
          </div>
          {days.map((day, di) => {
            const placed = lanes(byDay.get(day) ?? []);
            return (
              <div key={day} className={cn("relative border-l border-line", day === d.today && "bg-brand-50/40")}>
                {hours.map((h) => <div key={h} className="border-t border-line/70" style={{ height: HOUR }} />)}
                {placed.map(({ e, lane, of }, i) => {
                  const top = ((Math.max(e.startMin, firstH * 60) - firstH * 60) / 60) * HOUR;
                  const height = Math.max(26, ((Math.min(e.endMin, lastH * 60) - Math.max(e.startMin, firstH * 60)) / 60) * HOUR - 3);
                  return (
                    <Link
                      key={`${e.kind}-${e.id}`}
                      href={e.href}
                      className={cn("cal-block absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-[11px] leading-tight shadow-card hover:z-10 hover:shadow-raised", TONE[e.tone].block)}
                      style={{ top: top + 1, height, left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)`, "--i": di + i } as CSSProperties}
                    >
                      <span className="block truncate font-semibold">{e.title}</span>
                      <span className="block truncate opacity-75 tabular-nums">{clock(e.startMin)}{e.customer ? ` · ${e.customer}` : ""}</span>
                    </Link>
                  );
                })}
                {showNow && day === d.today ? (
                  <div aria-hidden className="pointer-events-none absolute right-0 left-0 z-20" style={{ top: nowTop }}>
                    <span className="absolute -top-[5px] -left-[5px] h-2.5 w-2.5 rounded-full bg-brand-500 shadow-[0_0_0_4px_rgb(16_185_129_/_.2)]" />
                    <span className="block h-0.5 bg-brand-500" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
