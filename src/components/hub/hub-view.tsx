import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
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
import type { InvoiceSummary } from "@/modules/invoices/queries";
import { invoiceNumber } from "@/modules/invoices/status";
import type { Lead } from "@/modules/leads/queries";
import { STATUS_META } from "@/modules/leads/status";
import { setMonthlyGoal } from "@/modules/organizations/actions";
import type { MonthTotal, QuoteListItem, QuoteSummary } from "@/modules/quotes/queries";
import { quoteNumber } from "@/modules/quotes/status";
import { GoalRing } from "./goal-ring";
import { MonthBars } from "./month-bars";
import { SkyScene, type DayPart } from "./sky-scene";

export type HubStep = { done: boolean; href: string; label: string; icon: IconName };
export type HubAction = { href: string; label: string; icon: IconName };

export type HubData = {
  orgId: string;
  firstName: string | null;
  dayPart: DayPart;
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
  months: MonthTotal[];
};

const GREETING: Record<DayPart, string> = { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" };

const ACTION_TONES = [
  "bg-brand-600 text-brand-50",
  "bg-clay-500 text-clay-50",
  "bg-saffron-400 text-saffron-900",
  "bg-plum-500 text-plum-50",
  "bg-chrome text-saffron-300",
];

const FUNNEL: Array<{ key: LeadStatus; bar: string }> = [
  { key: "new", bar: "bg-clay-400" },
  { key: "contacted", bar: "bg-plum-400" },
  { key: "quoted", bar: "bg-saffron-400" },
  { key: "won", bar: "bg-brand-500" },
];

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** One sentence that says what today is about. */
function todayLine(d: HubData): string {
  const parts: string[] = [];
  if (d.newLeads.length) parts.push(`${plural(d.newLeads.length, "new inquiry", "new inquiries")} to answer`);
  if (d.followUps.length) parts.push(`${plural(d.followUps.length, "customer", "customers")} to nudge`);
  if (d.invoices.unpaidTotalMinor > 0) parts.push(`${formatMoney(d.invoices.unpaidTotalMinor, d.currency, { compact: true })} on its way to you`);
  if (parts.length === 0) return d.quotes.openCount ? "All caught up. Your quotes are with your customers." : "A clear day. A good one to send a quote.";
  if (parts.length === 1) return `Today: ${parts[0]}.`;
  return `Today: ${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}.`;
}

function followUpReason(f: FollowUp, tz: string): string {
  if (f.kind === "invoice") {
    const days = Math.max(1, Math.floor((Date.now() - new Date(f.since).getTime()) / 86_400_000));
    return `Payment ${plural(days, "day", "days")} late`;
  }
  if (f.viewCount > 0 && f.lastViewedAt) return `Opened ${f.viewCount === 1 ? "once" : `${f.viewCount}×`}, last ${relativeTime(f.lastViewedAt, tz)}. No answer yet`;
  return `Sent ${relativeTime(f.since, tz)}, not opened yet`;
}

export function HubView({ data: d }: { data: HubData }) {
  const cur = d.currency;
  const funnelMax = Math.max(1, ...FUNNEL.map((f) => d.leadCounts[f.key]));
  const doneCount = d.setup.filter((s) => s.done).length;
  const agendaCount = d.newLeads.length + d.followUps.length;

  return (
    <>
      {d.sample ? <SampleDataCard organizationId={d.orgId} mode={d.sample} /> : null}

      {/* Hero: greeting, the day in one line, and the monthly goal */}
      <section className="animate-enter relative overflow-hidden rounded-[2rem] bg-chrome text-chrome-ink shadow-raised" style={stagger(0)}>
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div aria-hidden className="blob animate-morph absolute -bottom-24 -left-16 h-64 w-64 bg-brand-600/25 blur-2xl" />
        <div className="relative grid grid-cols-[1fr_auto] gap-4 p-5 sm:p-7">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-[0.14em] text-chrome-soft uppercase">{d.today}</p>
            <h1 className="mt-2 text-[34px] leading-[1.05] font-medium sm:text-5xl">
              <span className="italic">{GREETING[d.dayPart]}</span>
              {d.firstName ? (
                <>
                  ,<br />
                  <span className="relative inline-block text-saffron-300">
                    {d.firstName}
                    <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full">
                      <path d="M2 6 C 20 2, 35 9, 52 5 S 85 3, 98 6" stroke="#d6744f" strokeWidth="2.5" fill="none" strokeLinecap="round" pathLength={1} className="animate-draw" />
                    </svg>
                  </span>
                </>
              ) : null}
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-chrome-soft">{todayLine(d)}</p>
          </div>
          <SkyScene part={d.dayPart} className="h-36 w-24 shrink-0 sm:h-48 sm:w-32" />
        </div>

        <div className="relative border-t border-chrome-line px-5 py-4 sm:px-7">
          {d.goalMinor ? (
            <div className="flex items-center justify-between gap-3">
              <GoalRing valueMinor={d.quotes.wonMonthTotalMinor} goalMinor={d.goalMinor} currency={cur} />
              {d.canSetGoal ? <GoalForm orgId={d.orgId} goalMinor={d.goalMinor} currency={cur} label="Change" /> : null}
            </div>
          ) : d.canSetGoal ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-chrome-soft">
                <span className="font-medium text-chrome-ink">Set a monthly goal.</span> Watch it fill up as quotes get accepted.
              </p>
              <GoalForm orgId={d.orgId} goalMinor={null} currency={cur} label="Set goal" />
            </div>
          ) : (
            <p className="text-sm text-chrome-soft">
              Won this month: <span className="font-semibold text-chrome-ink">{formatMoney(d.quotes.wonMonthTotalMinor, cur)}</span>
            </p>
          )}
        </div>
      </section>

      {/* Quick actions */}
      <nav aria-label="Quick actions" className="-mx-4 mt-5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        <ul className="flex gap-2 sm:gap-4 md:justify-between">
          {d.actions.map((a, i) => (
            <li key={a.label} className="animate-enter shrink-0" style={stagger(i + 1)}>
              <Link href={a.href} className="group flex w-[66px] flex-col items-center gap-1.5 text-center text-xs font-medium text-ink-soft">
                <span className={cn("blob grid h-14 w-14 place-items-center shadow-card transition-transform duration-300 group-hover:-translate-y-1 group-active:scale-95", ACTION_TONES[i % ACTION_TONES.length])}>
                  <Icon name={a.icon} className="h-6 w-6" />
                </span>
                <span className="leading-tight group-hover:text-ink">{a.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Money, from promise to paid */}
      <section aria-label="Money" className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MoneyTile
          i={1}
          href={`/o/${d.orgId}/quotes?status=sent`}
          label="Waiting on customers"
          value={d.quotes.openTotalMinor}
          currency={cur}
          note={plural(d.quotes.openCount, "quote out", "quotes out")}
          tone="saffron"
          icon="clock"
        />
        <MoneyTile
          i={2}
          href={`/o/${d.orgId}/quotes?status=accepted`}
          label="Won this month"
          value={d.quotes.wonMonthTotalMinor}
          currency={cur}
          note={`${d.quotes.wonMonthCount} accepted`}
          tone="brand"
          icon="trendingUp"
        />
        <MoneyTile
          i={3}
          href={`/o/${d.orgId}/invoices?status=${d.invoices.overdueCount ? "overdue" : "sent"}`}
          label="To be paid"
          value={d.invoices.unpaidTotalMinor}
          currency={cur}
          note={d.invoices.overdueCount ? `${d.invoices.overdueCount} overdue` : plural(d.invoices.unpaidCount, "invoice", "invoices")}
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
          note={plural(d.invoices.paidMonthCount, "payment", "payments")}
          tone="plum"
          icon="check"
        />
      </section>

      {/* Your day */}
      <Card className="animate-enter mt-5 overflow-hidden" style={stagger(3)}>
        <CardHeader
          title="Your day"
          description={agendaCount ? `${plural(agendaCount, "thing", "things")} that turn into money` : undefined}
        />
        {agendaCount === 0 ? (
          <CardBody className="flex items-center gap-4">
            <span className="blob animate-morph grid h-14 w-14 shrink-0 place-items-center bg-brand-100 text-brand-700">
              <Icon name="check" className="h-6 w-6" strokeWidth={2.25} />
            </span>
            <p className="text-sm text-ink-soft">
              <span className="block font-medium text-ink">All caught up.</span>
              New inquiries and customers to nudge will appear here.
            </p>
          </CardBody>
        ) : (
          <ul className="divide-y divide-line/70">
            {d.newLeads.slice(0, 4).map((l, i) => (
              <li key={l.id} className="animate-enter" style={stagger(i + 4)}>
                <Link href={`/o/${d.orgId}/leads/${l.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
                  <span className="relative">
                    <Avatar name={l.name} />
                    <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-clay-500 ring-2 ring-surface" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{l.name}</span>
                    <span className="block truncate text-sm text-ink-soft">{l.message ? `“${l.message}”` : "New inquiry"} · {relativeTime(l.createdAt, d.timeZone)}</span>
                  </span>
                  <span className="rounded-full bg-clay-50 px-2.5 py-1 text-xs font-semibold text-clay-700">Reply</span>
                </Link>
              </li>
            ))}
            {d.followUps.slice(0, 5).map((f, i) => {
              const hot = f.kind === "quote" && f.viewCount > 0;
              return (
                <li key={`${f.kind}-${f.id}`} className="animate-enter" style={stagger(i + 5)}>
                  <Link
                    href={`/o/${d.orgId}/${f.kind === "quote" ? "quotes" : "invoices"}/${f.id}`}
                    className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5"
                  >
                    <span
                      className={cn(
                        "arch-sm grid h-10 w-9 shrink-0 place-items-center",
                        f.kind === "invoice" ? "bg-brick-100 text-brick-700" : hot ? "bg-brand-100 text-brand-700" : "bg-saffron-100 text-saffron-800",
                      )}
                    >
                      <Icon name={f.kind === "invoice" ? "receipt" : hot ? "eye" : "clock"} className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {f.customerName}{" "}
                        <span className="font-normal text-ink-faint">· {f.kind === "quote" ? quoteNumber(f.number ?? 0) : invoiceNumber(f.number)}</span>
                      </span>
                      <span className={cn("block truncate text-sm", f.kind === "invoice" ? "text-brick-700" : "text-ink-soft")}>{followUpReason(f, d.timeZone)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold tabular-nums">{formatMoney(f.totalMinor, f.currencyCode, { compact: true })}</span>
                      <span className="text-xs font-semibold text-brand-700">Nudge →</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {d.months.some((m) => m.totalMinor > 0) ? (
        <Card className="animate-enter mt-5" style={stagger(4)}>
          <CardHeader title="Your last six months" />
          <CardBody>
            <MonthBars months={d.months} currency={cur} />
          </CardBody>
        </Card>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* Pipeline */}
        <Card className="animate-enter" style={stagger(4)}>
          <CardHeader
            title="Pipeline"
            description={plural(d.leadCounts.new + d.leadCounts.contacted + d.leadCounts.quoted, "open lead", "open leads")}
            action={<Link href={`/o/${d.orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline">Leads</Link>}
          />
          <CardBody>
            <ul className="space-y-3.5">
              {FUNNEL.map((f, i) => (
                <li key={f.key}>
                  <Link href={`/o/${d.orgId}/leads?status=${f.key}`} className="group block">
                    <span className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="text-ink-soft group-hover:text-ink">{STATUS_META[f.key].label}</span>
                      <span className="font-semibold tabular-nums">{d.leadCounts[f.key]}</span>
                    </span>
                    <span className="block h-3 overflow-hidden rounded-full bg-muted">
                      <span
                        className={cn("animate-grow-x block h-full rounded-full", f.bar)}
                        style={{ ...stagger(i), width: `${Math.max(d.leadCounts[f.key] ? 8 : 0, (d.leadCounts[f.key] / funnelMax) * 100)}%` }}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        {/* Setup, or the business at a glance */}
        {doneCount < d.setup.length ? (
          <Card className="animate-enter" style={stagger(5)}>
            <CardHeader title="Get set up" description={`${doneCount} of ${d.setup.length} done`} />
            <div className="px-4 pt-3 sm:px-5">
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="animate-grow-x block h-full rounded-full bg-gradient-to-r from-brand-500 to-saffron-400" style={{ width: `${(doneCount / d.setup.length) * 100}%` }} />
              </span>
            </div>
            <ul className="py-1">
              {d.setup.map((s) => (
                <li key={s.label}>
                  <Link href={s.href} className="flex min-h-13 items-center gap-3 px-4 py-2 text-sm hover:bg-muted/60 sm:px-5">
                    <span className={cn("grid h-7 w-7 place-items-center rounded-full", s.done ? "bg-brand-500 text-white" : "border border-dashed border-ink-faint text-ink-faint")}>
                      <Icon name={s.done ? "check" : s.icon} className="h-3.5 w-3.5" strokeWidth={s.done ? 2.5 : 1.75} />
                    </span>
                    <span className={cn("flex-1", s.done ? "text-ink-faint line-through" : "font-medium")}>{s.label}</span>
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
              <Link key={s.label} href={s.href} className="lift animate-enter group rounded-3xl border border-line/80 bg-surface p-4 shadow-card" style={stagger(i + 5)}>
                <span className="flex items-center justify-between text-sm text-ink-soft">
                  {s.label}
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
            action={<Link href={`/o/${d.orgId}/quotes`} className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
          />
          {d.recentQuotes.length === 0 ? (
            <CardBody><p className="text-sm text-ink-soft">No quotes yet. Create one from a lead or from Quotes.</p></CardBody>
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
            action={<Link href={`/o/${d.orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
          />
          {d.openLeads.length === 0 ? (
            <CardBody><p className="text-sm text-ink-soft">No open leads right now.</p></CardBody>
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
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", LEAD_CHIP[l.status])}>{STATUS_META[l.status].label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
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
  saffron: { blob: "bg-saffron-300/50", icon: "text-saffron-700", value: "text-ink" },
  brand: { blob: "bg-brand-300/45", icon: "text-brand-700", value: "text-brand-800" },
  clay: { blob: "bg-clay-300/45", icon: "text-clay-700", value: "text-ink" },
  plum: { blob: "bg-plum-300/40", icon: "text-plum-700", value: "text-ink" },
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
  currency: string;
  note: string;
  tone: keyof typeof TILE_TONES;
  icon: IconName;
  alert?: boolean;
}) {
  const t = TILE_TONES[tone];
  return (
    <Link href={href} className="lift animate-enter relative overflow-hidden rounded-3xl border border-line/80 bg-surface p-4 shadow-card" style={stagger(i)}>
      <span aria-hidden className={cn("blob animate-morph absolute -top-8 -right-8 h-24 w-24", t.blob)} style={{ animationDelay: `${-i * 3}s` }} />
      <span className="relative flex items-center justify-between gap-2 text-[13px] leading-tight text-ink-soft">
        {label}
        <Icon name={icon} className={cn("h-[18px] w-[18px] shrink-0", t.icon)} />
      </span>
      <span className={cn("relative mt-2 block font-display text-[26px] leading-none font-semibold tabular-nums", t.value)}>
        <CountUp value={value} currency={currency} compact />
      </span>
      <span className={cn("relative mt-1.5 block text-xs", alert ? "font-semibold text-brick-700" : "text-ink-faint")}>{note}</span>
    </Link>
  );
}

function GoalForm({ orgId, goalMinor, currency, label }: { orgId: string; goalMinor: number | null; currency: string; label: string }) {
  return (
    <details className="group relative shrink-0">
      <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-sm font-medium hover:bg-white/10 [&::-webkit-details-marker]:hidden">
        <Icon name="pencil" className="h-3.5 w-3.5" /> {label}
      </summary>
      <div className="absolute right-0 bottom-full z-10 mb-2 w-64 rounded-2xl bg-surface p-4 text-ink shadow-raised">
        <ActionForm action={setMonthlyGoal} className="space-y-3">
          <input type="hidden" name="organizationId" value={orgId} />
          <TextField
            name="goal"
            label={`Sales goal per month (${currency})`}
            hint="Accepted quotes count towards it. Leave empty to remove."
            inputMode="decimal"
            placeholder="5000"
            defaultValue={goalMinor ? minorToInput(goalMinor, currency) : ""}
            maxLength={20}
            autoComplete="off"
          />
          <SubmitButton size="sm" pendingLabel="Saving…">Save goal</SubmitButton>
        </ActionForm>
      </div>
    </details>
  );
}
