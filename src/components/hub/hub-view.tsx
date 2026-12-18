import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { T } from "@/components/i18n/lang-provider";
import { tx } from "@/components/i18n/tx";
import { SampleDataCard } from "@/components/org/sample-data-card";
import { QuoteRow } from "@/components/quotes/quote-row";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { formatMoney, minorToInput } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { LeadStatus } from "@/lib/types";
import type { FollowUp } from "@/modules/follow-ups/queries";
import { RemindLink } from "@/components/hub/remind-link";
import type { InvoiceSummary } from "@/modules/invoices/queries";
import { invoiceNumber } from "@/modules/invoices/status";
import type { Lead } from "@/modules/leads/queries";
import { STATUS_META } from "@/modules/leads/status";
import { setMonthlyGoal } from "@/modules/organizations/actions";
import type { MonthTotal, QuoteListItem, QuoteSummary } from "@/modules/quotes/queries";
import { quoteNumber } from "@/modules/quotes/status";
import { RevenueChart } from "./revenue-chart";
import { MonthForecast } from "./month-forecast";
import { Tilt } from "@/components/ui/tilt";
import type { HotQuote } from "@/modules/quotes/overview";
import type { DayPart } from "./day-part";

export type HubStep = { done: boolean; href: string; label: string; icon: IconName };
export type HubAction = { href: string; label: string; icon: IconName };

export type HubData = {
  orgId: string;
  firstName: string | null;
  /** The business's name while it is brand new (its first minutes), for the "it's live" moment. */
  justBuilt?: string | null;
  dayPart: DayPart;
  /** The hour (0–23) in the business's time zone, for the sun's place on its arc. */
  hour?: number;
  today: string;
  timeZone: string;
  currency: string;
  quotes: QuoteSummary;
  invoices: InvoiceSummary;
  goalMinor: number | null;
  canSetGoal: boolean;
  followUps: FollowUp[];
  newLeads: Lead[];
  openLeads: Lead[];
  leadCounts: Record<LeadStatus, number>;
  recentQuotes: QuoteListItem[];
  setup: HubStep[];
  actions: HubAction[];
  sample: "offer" | "loaded" | null;
  contactCount: number;
  memberCount: number;
  /** Up to 12 months, oldest first. */
  months: MonthTotal[];
  hotQuotes: HotQuote[];
  winRate: { won: number; decided: number };
};

const GREETING: Record<DayPart, string> = { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" };



/** "3 quotes out", in the app's language. */
function Count({ n, one, many }: { n: number; one: string; many: string }) {
  return <T vars={{ n }}>{`{n} ${n === 1 ? one : many}`}</T>;
}

/** One sentence that says what today is about. */
function TodayLine({ d }: { d: HubData }) {
  const parts: ReactNode[] = [];
  if (d.newLeads.length) parts.push(<Count n={d.newLeads.length} one="new inquiry to answer" many="new inquiries to answer" />);
  const questions = d.followUps.filter((f) => f.question).length;
  const toInvoice = d.followUps.filter((f) => f.toInvoice).length;
  const reminders = d.followUps.length - questions - toInvoice;
  if (questions) parts.push(<Count n={questions} one="question to reply to" many="questions to reply to" />);
  if (toInvoice) parts.push(<Count n={toInvoice} one="accepted quote to invoice" many="accepted quotes to invoice" />);
  if (reminders) parts.push(<Count n={reminders} one="customer to remind" many="customers to remind" />);
  if (d.invoices.unpaidTotalMinor > 0) {
    parts.push(<T vars={{ amount: formatMoney(d.invoices.unpaidTotalMinor, d.currency, { compact: true }) }}>{"{amount} on its way to you"}</T>);
  }
  if (parts.length === 0) return <T>{d.quotes.openCount ? "All caught up. Your quotes are with your customers." : "A clear day. A good one to send a quote."}</T>;
  return (
    <>
      <T>Today:</T>{" "}
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 ? (i === parts.length - 1 ? <> <T>and</T> </> : ", ") : null}
          {part}
        </span>
      ))}
      .
    </>
  );
}

function followUpReason(f: FollowUp, tz: string): ReactNode {
  if (f.question) return `“${f.question}”`;
  if (f.toInvoice) return <T>Accepted · no invoice yet</T>;
  if (f.kind === "invoice") {
    const days = Math.max(1, Math.floor((Date.now() - new Date(f.since).getTime()) / 86_400_000));
    return <Count n={days} one="day late" many="days late" />;
  }
  if (f.expiry?.expired) return `Expired ${f.expiry.label}. Renew and resend`;
  if (f.expiry) return `Expires ${f.expiry.label}${f.viewCount > 0 ? ` · opened ${f.viewCount === 1 ? "once" : `${f.viewCount}×`}` : ""}`;
  if (f.viewCount > 0 && f.lastViewedAt) return `Opened ${f.viewCount === 1 ? "once" : `${f.viewCount}×`}, last ${relativeTime(f.lastViewedAt, tz)}. No answer yet`;
  return `Sent ${relativeTime(f.since, tz)}, not opened yet`;
}

/** First days: the next three setup steps as big cards, the very first one lit up. */
function StartHere({ steps }: { steps: HubStep[] }) {
  const next = steps.filter((s) => !s.done).slice(0, 3);
  const done = steps.length - steps.filter((s) => !s.done).length;
  return (
    <section className="animate-enter-scale relative mb-6 overflow-hidden rounded-3xl hero-panel bg-chrome p-5 text-white shadow-glow sm:p-6">
      <div aria-hidden className="aurora -top-32 -right-24 h-64 w-[420px] opacity-40" />
      <div className="relative flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>Start here</T></p>
          <h2 className="mt-1 font-display text-2xl tracking-tight sm:text-3xl"><T>Three steps to your first paid job</T></h2>
        </div>
        <p className="text-sm text-chrome-soft tabular-nums">
          <T vars={{ done, total: steps.length }}>{"{done} of {total} done"}</T>
        </p>
      </div>
      <ol className="relative mt-5 grid gap-3 sm:grid-cols-3">
        {next.map((s, i) => (
          <li key={s.label} className="animate-enter" style={stagger(i + 1)}>
            <Link
              href={s.href}
              className={cn(
                "group flex h-full items-center gap-3 rounded-2xl p-4 ring-1 transition sm:flex-col sm:items-start",
                i === 0 ? "bg-white text-zinc-950 ring-white hover:-translate-y-0.5" : "bg-white/5 ring-white/10 hover:bg-white/10",
              )}
            >
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", i === 0 ? "bg-brand-500 text-white" : "bg-white/10 text-brand-300")}>
                <Icon name={s.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-xs font-semibold", i === 0 ? "text-brand-600" : "text-chrome-soft")}>
                  <T vars={{ n: done + i + 1 }}>{"Step {n}"}</T>
                </span>
                <span className="block font-semibold"><T>{s.label}</T></span>
              </span>
              <Icon name="arrowRight" className={cn("h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 sm:hidden", i === 0 ? "text-zinc-950" : "text-chrome-soft")} />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function HubView({ data: d }: { data: HubData }) {
  const cur = d.currency;
  const doneCount = d.setup.filter((s) => s.done).length;
  const agendaCount = d.newLeads.length + d.followUps.length;

  return (
    <>
      {d.justBuilt ? <JustBuilt name={d.justBuilt} /> : null}
      {d.sample ? <SampleDataCard organizationId={d.orgId} mode={d.sample} /> : null}

      {doneCount <= 2 && d.setup.length > 2 ? <StartHere steps={d.setup} /> : null}

      {/* Greeting, with the three numbers that matter */}
      <header className="flex flex-col gap-4">
        <div className="animate-enter min-w-0" style={stagger(0)}>
          <p className="flex items-center gap-2.5 text-xs font-medium tracking-[0.12em] text-ink-faint uppercase">
            {d.hour !== undefined ? <SunArc hour={d.hour} /> : null}
            {d.today}
          </p>
          <h1 className="mt-1.5 text-[32px] leading-tight sm:text-[40px]">
            <T>{GREETING[d.dayPart]}</T>
            {d.firstName ? `, ${d.firstName}` : ""}
          </h1>
          <p className="mt-1.5 max-w-xl text-[15px] text-ink-soft"><TodayLine d={d} /></p>
        </div>
        <ul className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
          <StatChip i={1} icon="trendingUp" spark={d.months.slice(-6).map((m) => m.totalMinor)} label="Won this month" value={<CountUp value={d.quotes.wonMonthTotalMinor} currency={cur} compact />} note={d.months.length > 1 ? <MonthChange months={d.months} light /> : null} />
          <StatChip i={2} icon="clock" label="Waiting on customers" value={<CountUp value={d.quotes.openTotalMinor} currency={cur} compact />} note={<Count n={d.quotes.openCount} one="quote out" many="quotes out" />} />
          <StatChip
            i={3}
            icon="chart"
            label="Win rate"
            value={d.winRate.decided ? `${Math.round((d.winRate.won / d.winRate.decided) * 100)}%` : "–"}
            note={d.winRate.decided ? <T vars={{ n: d.winRate.won, total: d.winRate.decided }}>{"{n} of {total} answered quotes"}</T> : <T>No answers yet</T>}
          />
        </ul>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          {/* Revenue, on a dark panel */}
          <section className="hero-panel animate-enter relative overflow-hidden rounded-2xl bg-chrome p-5 text-chrome-ink shadow-glow sm:p-6" style={stagger(2)}>
            <div aria-hidden className="aurora -right-32 -top-40 h-72 w-[520px] opacity-35" />
            <RevenueChart months={d.months} currency={cur} />
          </section>

          <Card className="animate-enter" style={stagger(4)}>
            <MonthForecast
              wonMinor={d.quotes.wonMonthTotalMinor}
              openMinor={d.quotes.openTotalMinor}
              winRate={d.winRate.decided ? d.winRate.won / d.winRate.decided : null}
              goalMinor={d.goalMinor}
              bestMinor={Math.max(0, ...d.months.map((m) => m.totalMinor))}
              currency={cur}
              action={d.canSetGoal ? <GoalForm orgId={d.orgId} goalMinor={d.goalMinor} currency={cur} label={d.goalMinor ? "Edit goal" : "Set a goal"} light /> : undefined}
            />
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
        {/* The biggest quotes still out */}
        <Card className="animate-enter flex flex-col" style={stagger(3)}>
          <CardHeader
            title="Biggest open quotes"
            description="Sent, not answered yet"
            action={<Link href={`/o/${d.orgId}/quotes?status=sent`} className="text-sm font-medium text-brand-700 hover:underline"><T>View all</T></Link>}
          />
          {d.hotQuotes.length === 0 ? (
            <CardBody className="flex flex-1 flex-col items-start justify-center gap-3">
              <p className="text-sm text-ink-soft"><T>Quotes you send show up here until the customer answers.</T></p>
              <Link href={`/o/${d.orgId}/quotes/new`} className="text-sm font-semibold text-brand-700"><T>New quote →</T></Link>
            </CardBody>
          ) : (
            <ul className="grid grid-cols-2 content-start gap-3 p-3 sm:p-4">
              {d.hotQuotes.map((q, i) => (
                <li key={q.id} className="animate-enter-scale min-w-0" style={stagger(i + 3)}>
                  <Tilt className="h-full rounded-2xl">
                    <Link
                      href={`/o/${d.orgId}/quotes/${q.id}`}
                      className="flex h-full min-h-36 flex-col rounded-2xl border border-line bg-surface p-3.5 shadow-card transition-shadow hover:shadow-raised"
                    >
                      <HotWhen q={q} tz={d.timeZone} />
                      <TimeLeft q={q} />
                      <span className="mt-2 line-clamp-2 text-sm leading-snug font-semibold">{q.title}</span>
                      <span className="mt-0.5 truncate text-xs text-ink-soft">{q.customerName}</span>
                      <span className="mt-auto flex items-end justify-between gap-2 pt-3">
                        <span className="font-display text-xl leading-none tabular-nums">{formatMoney(q.totalMinor, q.currencyCode, { compact: true })}</span>
                        <Views n={q.viewCount} />
                      </span>
                    </Link>
                  </Tilt>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <StageMix d={d} />
        </div>
      </div>

      {/* Quick actions */}
      <nav className="mt-5">
        <ul className="grid auto-cols-fr grid-flow-col gap-2 sm:flex sm:flex-wrap">
          {d.actions.map((a, i) => (
            <li key={a.label} className="animate-enter min-w-0" style={stagger(i + 2)}>
              <Link
                href={a.href}
                className={cn(
                  "lift flex h-full min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-line px-1 py-2 text-center text-[11px] leading-tight font-semibold shadow-card sm:min-h-11 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-0 sm:text-sm sm:whitespace-nowrap",
                  i === 0 ? "border-transparent bg-ink text-surface" : "bg-surface text-ink",
                )}
              >
                <Icon name={a.icon} className={cn("h-4 w-4", i === 0 ? "text-signal" : "text-ink-soft")} />
                <T>{a.label}</T>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Money, from promise to paid */}
      <section className="mt-5 grid grid-cols-2 gap-3 ">
        <MoneyTile
          i={3}
          href={`/o/${d.orgId}/invoices?status=${d.invoices.overdueCount ? "overdue" : "sent"}`}
          label="To be paid"
          value={d.invoices.unpaidTotalMinor}
          currency={cur}
          note={d.invoices.overdueCount ? <T vars={{ n: d.invoices.overdueCount }}>{"{n} overdue"}</T> : <Count n={d.invoices.unpaidCount} one="invoice" many="invoices" />}
          alert={d.invoices.overdueCount > 0}
          tone="clay"
          icon="receipt"
        />
        <MoneyTile
          i={4}
          href={`/o/${d.orgId}/invoices?status=paid`}
          label="Paid this month"
          value={d.invoices.paidMonthTotalMinor}
          currency={cur}
          note={<Count n={d.invoices.paidMonthCount} one="payment" many="payments" />}
          tone="plum"
          icon="check"
        />
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        {/* Your day */}
        <Card className="animate-enter overflow-hidden" style={stagger(3)}>
          <CardHeader
            title="Your day"
            description={agendaCount ? <Count n={agendaCount} one="thing that turns into money" many="things that turn into money" /> : undefined}
          />
          {agendaCount === 0 ? (
            <CardBody className="flex items-center gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                <Icon name="check" className="h-5 w-5" strokeWidth={2.25} />
              </span>
              <p className="text-sm text-ink-soft">
                <span className="block font-medium text-ink"><T>All caught up.</T></span>
                <T>New inquiries and customers to nudge will appear here.</T>
              </p>
            </CardBody>
          ) : (
            <ul className="divide-y divide-line/70">
              {d.newLeads.slice(0, 4).map((l, i) => (
                <li key={l.id} className="animate-enter" style={stagger(i + 4)}>
                  <Link href={`/o/${d.orgId}/leads/${l.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
                    <span className="relative">
                      <Avatar name={l.name} />
                      <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-clay-500 ring-2 ring-surface" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="block truncate text-sm text-ink-soft">{l.message ? `“${l.message}”` : <T>New inquiry</T>} · {relativeTime(l.createdAt, d.timeZone)}</span>
                    </span>
                    <span className="text-xs font-semibold text-brand-700"><T>Reply →</T></span>
                  </Link>
                </li>
              ))}
              {d.followUps.slice(0, 5).map((f, i) => {
                const hot = f.kind === "quote" && f.viewCount > 0;
                const asked = f.question !== null;
                const href = `/o/${d.orgId}/${f.kind === "quote" ? "quotes" : "invoices"}/${f.id}${asked ? "#messages" : f.toInvoice ? "#invoice" : ""}`;
                // The name links the whole row (after:inset-0); the Remind button sits above it.
                return (
                  <li
                    key={`${f.kind}-${f.id}`}
                    className="animate-enter relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5"
                    style={stagger(i + 5)}
                  >
                    <span
                      className={cn(
                        "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                        asked
                          ? "bg-plum-100 text-plum-700"
                          : f.toInvoice
                            ? "bg-brand-100 text-brand-700"
                            : f.kind === "invoice"
                            ? "bg-brick-100 text-brick-700"
                            : hot
                              ? "bg-brand-100 text-brand-700"
                              : "bg-saffron-100 text-saffron-800",
                      )}
                    >
                      <Icon name={asked ? "message" : f.toInvoice ? "check" : f.kind === "invoice" ? "receipt" : hot ? "eye" : "clock"} className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <Link href={href} className="block truncate font-medium after:absolute after:inset-0">
                        {f.customerName}{" "}
                        <span className="font-normal text-ink-faint">· {f.kind === "quote" ? quoteNumber(f.number ?? 0) : invoiceNumber(f.number)}</span>
                      </Link>
                      <span className={cn("block truncate text-sm", (f.kind === "invoice" && !asked) || f.expiry ? "text-brick-700" : "text-ink-soft")}>
                        {followUpReason(f, d.timeZone)}
                      </span>
                    </span>
                    <span className="relative flex shrink-0 flex-col items-end gap-1">
                      <span className="font-semibold tabular-nums">{formatMoney(f.totalMinor, f.currencyCode, { compact: true })}</span>
                      {asked ? (
                        <span className="text-xs font-semibold text-brand-700"><T>Reply →</T></span>
                      ) : f.toInvoice ? (
                        <span className="text-xs font-semibold text-brand-700"><T>Invoice →</T></span>
                      ) : !f.reminder ? (
                        <span className="text-xs font-semibold text-brand-700"><T>Open →</T></span>
                      ) : (
                        <RemindLink orgId={d.orgId} kind={f.kind} id={f.id} phone={f.phone} message={f.reminder} />
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Setup, or the business at a glance */}
        {doneCount < d.setup.length ? (
          <Card className="animate-enter" style={stagger(5)}>
            <CardHeader title="Get set up" description={<T vars={{ done: doneCount, total: d.setup.length }}>{"{done} of {total} done"}</T>} />
            <div className="px-4 pt-3 sm:px-5">
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="animate-grow-x block h-full rounded-full bg-brand-600" style={{ width: `${(doneCount / d.setup.length) * 100}%` }} />
              </span>
            </div>
            <ul className="py-1">
              {d.setup.map((s) => (
                <li key={s.label}>
                  <Link href={s.href} className="flex min-h-13 items-center gap-3 px-4 py-2 text-sm hover:bg-muted/60 sm:px-5">
                    <span className={cn("grid h-7 w-7 place-items-center rounded-full", s.done ? "bg-brand-500 text-white" : "border border-line text-ink-faint")}>
                      <Icon name={s.done ? "check" : s.icon} className="h-3.5 w-3.5" strokeWidth={s.done ? 2.5 : 1.75} />
                    </span>
                    <span className={cn("flex-1", s.done ? "text-ink-faint line-through" : "font-medium")}><T>{s.label}</T></span>
                    {!s.done ? <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" /> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {[
              { href: `/o/${d.orgId}/customers`, label: "Customers", value: d.contactCount, icon: "customers" as IconName },
              { href: `/o/${d.orgId}/members`, label: "Team", value: d.memberCount, icon: "team" as IconName },
            ].map((s, i) => (
              <Link key={s.label} href={s.href} className="animate-enter lift group rounded-2xl border border-line bg-surface p-4 shadow-card" style={stagger(i + 5)}>
                <span className="flex items-center justify-between text-sm text-ink-soft">
                  <T>{s.label}</T>
                  <Icon name={s.icon} className="h-[18px] w-[18px] text-ink-faint group-hover:text-brand-600" />
                </span>
                <span className="mt-2 block font-display text-3xl font-semibold tabular-nums"><CountUp value={s.value} /></span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="animate-enter overflow-hidden" style={stagger(6)}>
          <CardHeader
            title="Recent quotes"
            action={<Link href={`/o/${d.orgId}/quotes`} className="text-sm font-medium text-brand-700 hover:underline"><T>View all</T></Link>}
          />
          {d.recentQuotes.length === 0 ? (
            <CardBody><p className="text-sm text-ink-soft"><T>No quotes yet. Create one from a lead or from Quotes.</T></p></CardBody>
          ) : (
            <ul className="divide-y divide-line/70">
              {d.recentQuotes.slice(0, 5).map((q, i) => (
                <QuoteRow key={q.id} orgId={d.orgId} quote={q} index={i} timeZone={d.timeZone} />
              ))}
            </ul>
          )}
        </Card>

        <Card className="animate-enter" style={stagger(7)}>
          <CardHeader
            title="Open leads"
            action={<Link href={`/o/${d.orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline"><T>View all</T></Link>}
          />
          {d.openLeads.length === 0 ? (
            <CardBody><p className="text-sm text-ink-soft"><T>No open leads right now.</T></p></CardBody>
          ) : (
            <ul className="divide-y divide-line/70">
              {d.openLeads.slice(0, 5).map((l, i) => (
                <li key={l.id} className="animate-enter" style={stagger(i)}>
                  <Link href={`/o/${d.orgId}/leads/${l.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                    <Avatar name={l.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="block text-xs text-ink-faint">{relativeTime(l.createdAt, d.timeZone)}</span>
                    </span>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", LEAD_CHIP[l.status])}><T>{STATUS_META[l.status].label}</T></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Link
        href={`/o/${d.orgId}/invite`}
        className="animate-enter lift mt-5 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card"
        style={stagger(8)}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-surface">
          <Icon name="share" className="h-[18px] w-[18px] text-signal" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium"><T>Know a business that could use this?</T></span>
          <span className="block text-sm text-ink-soft"><T>Send them your invite link.</T></span>
        </span>
        <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
      </Link>
    </>
  );
}

const LEAD_CHIP: Record<LeadStatus, string> = {
  new: "bg-clay-100 text-clay-800",
  contacted: "bg-plum-100 text-plum-800",
  quoted: "bg-saffron-100 text-saffron-800",
  won: "bg-brand-100 text-brand-800",
  lost: "bg-muted text-ink-soft",
};

const TILE_TONES = {
  saffron: "bg-saffron-400",
  brand: "bg-ink/30",
  clay: "bg-clay-500",
  plum: "bg-brand-500",
};

function MoneyTile({
  i,
  href,
  label,
  value,
  currency,
  note,
  tone,
  icon,
  alert,
}: {
  i: number;
  href: string;
  label: string;
  value: number;
  currency?: string;
  note: ReactNode;
  tone: keyof typeof TILE_TONES;
  icon: IconName;
  alert?: boolean;
}) {
  const t = TILE_TONES[tone];
  return (
    <Link href={href} className="animate-enter lift group rounded-2xl border border-line bg-surface p-4 shadow-card" style={stagger(i)}>
      <span className="flex items-center gap-2 text-[13px] leading-tight text-ink-soft">
        <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", t)} />
        <T>{label}</T>
      </span>
      <span className="mt-2.5 block font-display text-[28px] leading-none tabular-nums">
        {currency ? <CountUp value={value} currency={currency} compact /> : <CountUp value={value} />}
      </span>
      <span className={cn("mt-2 flex items-center justify-between text-xs", alert ? "font-semibold text-brick-700" : "text-ink-faint")}>
        {tx(note)}
        <Icon name={icon} className="h-4 w-4 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
    </Link>
  );
}

function GoalForm({ orgId, goalMinor, currency, label, light }: { orgId: string; goalMinor: number | null; currency: string; label: string; light?: boolean }) {
  return (
    <details className="group relative shrink-0">
      <summary
        className={cn(
          "inline-flex min-h-9 min-w-9 cursor-pointer list-none items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium sm:px-3 [&::-webkit-details-marker]:hidden",
          light ? "border-line text-ink hover:bg-muted" : "border-white/15 text-chrome-ink hover:bg-white/10",
        )}
      >
        <Icon name="pencil" className="h-3.5 w-3.5" /> <span className="sr-only sm:not-sr-only"><T>{label}</T></span>
      </summary>
      <div className="absolute top-full right-0 z-10 mt-2 w-64 rounded-xl border border-line bg-surface p-4 text-ink shadow-raised">
        <ActionForm action={setMonthlyGoal} className="space-y-3">
          <input type="hidden" name="organizationId" value={orgId} />
          <TextField
            name="goal"
            label="Sales goal per month"
            hint="Accepted quotes count towards it. Leave empty to remove."
            inputMode="decimal"
            placeholder={`5000 ${currency}`}
            defaultValue={goalMinor ? minorToInput(goalMinor, currency) : ""}
            maxLength={20}
            autoComplete="off"
          />
          <SubmitButton size="sm" pendingLabel="Saving…"><T>Save goal</T></SubmitButton>
        </ActionForm>
      </div>
    </details>
  );
}

function StatChip({ i, icon, label, value, note, spark }: { i: number; icon: IconName; label: string; value: ReactNode; note: ReactNode; spark?: number[] }) {
  return (
    <li className="animate-enter flex min-w-52 shrink-0 snap-start sm:min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-card" style={stagger(i)}>
      {spark && spark.some((v) => v > 0) ? (
        <Spark values={spark} />
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block font-display text-xl leading-tight tabular-nums">{value}</span>
        <span className="block truncate text-xs text-ink-faint">
          <T>{label}</T>
          {note ? <> · {tx(note)}</> : null}
        </span>
      </span>
    </li>
  );
}

/** The sun on its day arc, the meridian at noon: where today stands, like the logo. */
function SunArc({ hour }: { hour: number }) {
  const f = Math.max(0, Math.min(1, (hour - 6) / 14));
  const up = hour >= 6 && hour <= 20;
  const a = Math.PI * f;
  const x = 22 - 18 * Math.cos(a);
  const y = 17 - 14 * Math.sin(a);
  return (
    <svg viewBox="0 0 44 20" className="h-5 w-11 shrink-0 overflow-visible" aria-hidden>
      <path d="M4 17 A18 14 0 0 1 40 17" fill="none" className="stroke-line" strokeWidth="1.25" strokeDasharray="2 2.5" />
      <line x1="22" y1="2" x2="22" y2="19" className="stroke-ink-faint" strokeWidth="1" strokeOpacity=".5" />
      <line x1="1" y1="17" x2="43" y2="17" className="stroke-line" strokeWidth="1" />
      <circle cx={x} cy={y} r="3.2" className={up ? "fill-brand-500" : "fill-surface stroke-ink-faint"} strokeWidth="1" />
    </svg>
  );
}

/** A tiny line of the last months, the newest month as a dot. */
function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [2 + (i / Math.max(1, values.length - 1)) * 32, 30 - (v / max) * 22] as const);
  const last = pts[pts.length - 1];
  return (
    <span className="grid h-9 w-11 shrink-0 place-items-center rounded-xl bg-brand-50">
      <svg viewBox="0 0 36 34" className="h-7 w-9 overflow-visible" aria-hidden>
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" className="stroke-brand-500" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={last[0]} cy={last[1]} r="2.6" className="fill-brand-600" />
      </svg>
    </span>
  );
}

const STAGES: Array<{ key: LeadStatus; dot: string }> = [
  { key: "new", dot: "bg-sky-500" },
  { key: "contacted", dot: "bg-violet-500" },
  { key: "quoted", dot: "bg-amber-500" },
];

/** Open leads split by stage, as one bar. */
function StageMix({ d }: { d: HubData }) {
  const open = STAGES.reduce((s, x) => s + d.leadCounts[x.key], 0);
  return (
    <Card className="animate-enter" style={stagger(5)}>
      <CardHeader
        title="Pipeline"
        action={<Link href={`/o/${d.orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline"><T>Board</T></Link>}
      />
      <CardBody>
        <p className="flex items-baseline gap-2">
          <span className="font-display text-3xl leading-none tabular-nums"><CountUp value={open} /></span>
          <span className="text-sm text-ink-soft"><T>open leads</T></span>
        </p>
        <span className="mt-4 flex h-3 gap-[2px] overflow-hidden rounded-full bg-muted">
          {open > 0
            ? STAGES.filter((x) => d.leadCounts[x.key] > 0).map((x, i) => (
                <span key={x.key} className={cn("animate-grow-x h-full first:rounded-l-full last:rounded-r-full", x.dot)} style={{ ...stagger(i), width: `${(d.leadCounts[x.key] / open) * 100}%` }} />
              ))
            : null}
        </span>
        <ul className="mt-3 space-y-1.5 text-sm">
          {STAGES.map((x) => (
            <li key={x.key}>
              <Link href={`/o/${d.orgId}/leads?status=${x.key}&view=list`} className="flex items-center gap-2 text-ink-soft hover:text-ink">
                <span className={cn("h-2 w-2 rounded-full", x.dot)} />
                <span className="flex-1"><T>{STATUS_META[x.key].label}</T></span>
                <span className="font-semibold text-ink tabular-nums">{d.leadCounts[x.key]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

/** How much of the quote's validity is left, 0–1, or null without an expiry date. */
function timeLeft(q: HotQuote): number | null {
  if (!q.validUntil) return null;
  const end = Date.parse(`${q.validUntil}T23:59:59Z`);
  const start = Date.parse(q.sentAt);
  if (!(end > start)) return 0;
  return Math.max(0, Math.min(1, (end - Date.now()) / (end - start)));
}

/** A thin bar that drains as the quote nears its expiry date. */
function TimeLeft({ q }: { q: HotQuote }) {
  const left = timeLeft(q);
  if (left === null) return null;
  return (
    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted" title={`${Math.round(left * 100)}%`}>
      <span
        className={cn("animate-grow-x block h-full rounded-full", left < 0.25 ? "bg-clay-500" : left < 0.5 ? "bg-amber-400" : "bg-brand-400")}
        style={{ width: `${Math.max(3, left * 100)}%` }}
      />
    </span>
  );
}

/** How often the customer opened it, as up to five dots. */
function Views({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-1" title={`${n}×`}>
      <span className="sr-only"><T vars={{ n }}>{"Opened {n}×"}</T></span>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} aria-hidden className={cn("h-1.5 w-1.5 rounded-full", i < n ? "bg-brand-500" : "bg-line")} />
      ))}
    </span>
  );
}

function isPast(date: Date): boolean {
  return date.getTime() < Date.now() - 12 * 3_600_000;
}

/** "Expires 21 Dec", or when it was sent. */
function HotWhen({ q, tz }: { q: HotQuote; tz: string }) {
  if (q.validUntil) {
    const date = new Date(`${q.validUntil}T12:00:00Z`);
    const label = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    const past = isPast(date);
    return (
      <span className={cn("flex items-center gap-1.5 text-[11px]", past ? "text-brick-700" : "text-ink-faint")}>
        <span className={cn("h-1.5 w-1.5 rounded-full", past ? "bg-brick-500" : "bg-amber-500")} />
        <T vars={{ date: label }}>{past ? "Expired {date}" : "Expires {date}"}</T>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-ink-faint">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
      <T vars={{ when: relativeTime(q.sentAt, tz) }}>{"Sent {when}"}</T>
    </span>
  );
}

function MonthChange({ months, light }: { months: MonthTotal[]; light?: boolean }) {
  const last = months.at(-1)?.totalMinor ?? 0;
  const prev = months.at(-2)?.totalMinor ?? 0;
  if (prev <= 0) return null;
  const change = Math.round(((last - prev) / prev) * 100);
  return (
    <span className={light ? (change >= 0 ? "font-medium text-brand-700" : "font-medium text-clay-700") : change >= 0 ? "text-chrome-good" : "text-chrome-bad"}>
      {light ? null : " · "}
      <T vars={{ change: `${change >= 0 ? "+" : "−"}${Math.abs(change)}%` }}>{"{change} on last month"}</T>
    </span>
  );
}

/** A brand-new business announces itself: its name comes into focus, word by word, on a glowing panel. */
function JustBuilt({ name }: { name: string }) {
  const words = [...name.trim().split(/\s+/), "is", "live."];
  const own = words.length - 2;
  return (
    <section aria-label={`${name} is live`} className="build-card hero-panel relative mb-6 overflow-hidden rounded-3xl bg-chrome p-5 text-chrome-ink shadow-glow sm:p-7">
      <div aria-hidden className="grid-lines absolute inset-0" />
      <div aria-hidden className="aurora -right-24 -bottom-40 h-72 w-[520px] opacity-60" />
      <p className="relative flex items-center gap-2 text-xs font-medium text-chrome-soft">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-signal" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
        </span>
        <T>Live now</T>
      </p>
      <p aria-hidden className="relative mt-3 font-display text-[40px] leading-[1.04] break-words sm:text-6xl">
        {words.map((word, i) => (
          <span key={`${word}-${i}`} className={cn("build-word mr-[0.22em] pb-[0.08em]", i >= own && "text-glow")} style={{ "--d": 300 + i * 110 } as CSSProperties}>
            {word}
          </span>
        ))}
      </p>
      <p className="relative mt-4 max-w-lg text-[15px] text-chrome-soft">
        <T>Built. Work through the checklist below to start catching inquiries, or try everything with example data first.</T>
      </p>
    </section>
  );
}
