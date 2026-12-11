import { T } from "@/components/i18n/lang-provider";
import { PlanBadge, UpgradeNote } from "@/components/billing/upgrade-note";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { formatMoney } from "@/lib/money";
import type { Insights } from "@/modules/insights/queries";

function monthLabel(ym: string, style: "short" | "long" = "short") {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en", { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" });
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-[28px] leading-tight tracking-[-0.03em] text-ink tabular-nums">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-soft">{sub}</p> : null}
    </div>
  );
}

/** Money received per month: one series, bars on a zero baseline, hover or tap a bar for its amount. */
function MonthlyChart({ months, currency }: { months: Insights["months"]; currency: string }) {
  const max = Math.max(...months.map((m) => m.paidMinor), 0);
  const money = (n: number) => formatMoney(n, currency);
  const last = months.length - 1;
  return (
    <figure>
      <div className="relative h-44 sm:h-52" aria-hidden={false}>
        {/* Recessive gridlines: the top value and the baseline. */}
        <div className="absolute inset-x-0 top-5 border-t border-dashed border-line" />
        {max > 0 ? <span className="absolute top-0 right-0 text-[11px] text-ink-faint tabular-nums">{formatMoney(max, currency, { compact: true })}</span> : null}
        <ol className="absolute inset-x-0 top-5 bottom-0 flex items-end justify-between gap-[2px] border-b border-line">
          {months.map((m, i) => {
            const h = max > 0 ? Math.max((m.paidMinor / max) * 100, m.paidMinor > 0 ? 2 : 0) : 0;
            return (
              <li key={m.month} className="group relative flex h-full flex-1 items-end justify-center">
                <span
                  tabIndex={0}
                  aria-label={`${monthLabel(m.month, "long")}: ${money(m.paidMinor)} received`}
                  className="relative flex h-full w-full max-w-6 items-end justify-center rounded-t-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                >
                  <span
                    className={i === last ? "w-full rounded-t-[4px] bg-brand-600" : "w-full rounded-t-[4px] bg-brand-500 transition-colors group-hover:bg-brand-600"}
                    style={{ height: `${h}%` }}
                  />
                  {/* Tooltip on hover or focus. */}
                  <span className="pointer-events-none absolute bottom-full z-10 mb-1.5 hidden rounded-lg bg-ink px-2 py-1 text-[11px] whitespace-nowrap text-surface shadow-soft-lg group-focus-within:block group-hover:block">
                    {monthLabel(m.month)} · {money(m.paidMinor)}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <ol aria-hidden className="mt-1.5 flex justify-between gap-[2px]">
        {months.map((m, i) => (
          <li key={m.month} className={i === last ? "flex-1 text-center text-[10px] font-semibold text-ink" : "flex-1 text-center text-[10px] text-ink-faint"}>
            {monthLabel(m.month).charAt(0)}
            <span className="hidden sm:inline">{monthLabel(m.month).slice(1)}</span>
          </li>
        ))}
      </ol>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-ink-soft hover:text-ink"><T>Show as table</T></summary>
        <table className="mt-1 w-full text-left">
          <thead>
            <tr className="text-xs text-ink-soft">
              <th className="py-1.5 font-medium"><T>Month</T></th>
              <th className="py-1.5 text-right font-medium"><T>Received</T></th>
              <th className="py-1.5 text-right font-medium"><T>Invoiced</T></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {[...months].reverse().map((m) => (
              <tr key={m.month}>
                <td className="py-1.5">{monthLabel(m.month, "long")}</td>
                <td className="py-1.5 text-right tabular-nums">{money(m.paidMinor)}</td>
                <td className="py-1.5 text-right text-ink-soft tabular-nums">{money(m.invoicedMinor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function InsightsView({
  orgId,
  currency,
  insights,
  plan,
}: {
  orgId: string;
  currency: string;
  insights: Insights | null;
  plan: "free" | "pro" | "team";
}) {
  const money = (n: number) => formatMoney(n, currency);

  if (!insights) {
    return (
      <>
        <PageHeader title="Insights" description="How the business is doing, from your own quotes and invoices." />
        <UpgradeNote orgId={orgId} plan="pro" title="See how your business is doing">
          <T>Money in each month, what&rsquo;s still owed, how often your quotes win, how fast customers pay and who your best customers are.</T>
        </UpgradeNote>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            ["chart", "Money received, month by month"],
            ["receipt", "What's outstanding and overdue"],
            ["check", "Your quote win rate"],
            ["clock", "Average days to get paid"],
            ["customers", "Your best customers"],
            ["team", "Results per person (Team)"],
          ].map(([icon, text]) => (
            <li key={text} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-sm shadow-card">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
                <Icon name={icon as "chart"} className="h-[18px] w-[18px]" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </>
    );
  }

  const thisMonth = insights.months.at(-1);
  const decided = insights.quotesWon + insights.quotesLost;
  const winRate = decided > 0 ? Math.round((insights.quotesWon / decided) * 100) : null;
  const yearTotal = insights.months.reduce((a, m) => a + m.paidMinor, 0);
  const topMax = Math.max(...insights.topCustomers.map((c) => c.paidMinor), 1);

  return (
    <>
      <PageHeader
        title="Insights"
        description="From your own quotes and invoices over the last 12 months. Example data isn't counted."
        action={
          <ButtonLink href={`/o/${orgId}/tax`} variant="secondary">
            <Icon name="note" className="h-4 w-4" /> <T>Tax summary</T>
          </ButtonLink>
        }
      />

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Received this month" value={money(thisMonth?.paidMinor ?? 0)} sub={`${money(yearTotal)} in 12 months`} />
          <Stat label="Still owed" value={money(insights.outstandingMinor)} sub={insights.overdueMinor > 0 ? `${money(insights.overdueMinor)} overdue` : "Nothing overdue"} />
          <Stat
            label="Quotes won"
            value={winRate === null ? "–" : `${winRate}%`}
            sub={decided > 0 ? `${insights.quotesWon} of ${decided} answered` : `${insights.quotesSent} sent, none answered yet`}
          />
          <Stat
            label="Days to get paid"
            value={insights.avgDaysToPaid === null ? "–" : String(Math.round(insights.avgDaysToPaid))}
            sub={insights.avgDaysToPaid === null ? "No paid invoices yet" : "On average, from sending"}
          />
        </div>

        <Card>
          <CardHeader title="Money received by month" description="Paid invoices, last 12 months. Tap a bar for the amount." />
          <CardBody>
            <MonthlyChart months={insights.months} currency={currency} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Best customers" description="By money received, last 12 months." />
          {insights.topCustomers.length === 0 ? (
            <CardBody className="text-sm text-ink-soft"><T>Once invoices are marked paid, your best customers show up here.</T></CardBody>
          ) : (
            <ol className="divide-y divide-line/70">
              {insights.topCustomers.map((c, i) => (
                <li key={c.name} className="px-4 py-3 sm:px-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate font-medium">
                      <span className="mr-2 text-ink-faint tabular-nums">{i + 1}</span>
                      {c.name}
                    </p>
                    <p className="shrink-0 font-medium tabular-nums">{money(c.paidMinor)}</p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${(c.paidMinor / topMax) * 100}%` }} />
                    </div>
                    <span className="shrink-0 text-xs text-ink-soft">{c.invoices === 1 ? "1 invoice" : `${c.invoices} invoices`}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                Results per person <PlanBadge plan="team" />
              </span>
            }
            description="Quotes and invoices each person made, last 12 months."
          />
          {insights.people ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-soft">
                    <th className="px-4 py-2.5 font-medium sm:px-5"><T>Person</T></th>
                    <th className="px-2 py-2.5 text-right font-medium"><T>Quotes sent</T></th>
                    <th className="px-2 py-2.5 text-right font-medium"><T>Won</T></th>
                    <th className="px-2 py-2.5 text-right font-medium"><T>Won value</T></th>
                    <th className="px-4 py-2.5 text-right font-medium sm:px-5"><T>Received</T></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {insights.people.map((p) => (
                    <tr key={p.userId}>
                      <td className="px-4 py-3 font-medium sm:px-5">{p.name}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{p.quotesSent}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{p.quotesWon}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{money(p.wonMinor)}</td>
                      <td className="px-4 py-3 text-right tabular-nums sm:px-5">{money(p.paidMinor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <CardBody>
              <UpgradeNote orgId={orgId} plan="team" title="See who's winning the work">
                {plan === "pro" ? "Team shows quotes sent, won and money in for each person." : "Part of Team."}
              </UpgradeNote>
            </CardBody>
          )}
        </Card>
      </div>
    </>
  );
}
