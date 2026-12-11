import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { categoryMeta } from "@/modules/expenses/categories";
import type { ExpenseListItem } from "@/modules/expenses/queries";

function monthLabel(month: string) {
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" });
}

function groupBy<T>(list: T[], key: (item: T) => string): Array<[string, T[]]> {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return [...groups.entries()];
}

function dayLabel(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** The expenses page: totals, where the money went, and every expense by month. */
export function ExpensesOverview({
  orgId,
  currency: cur,
  today,
  year,
  ready,
  expenses,
  canWrite,
  added,
}: {
  orgId: string;
  currency: string;
  today: string;
  year: number;
  ready: boolean;
  expenses: ExpenseListItem[];
  canWrite: boolean;
  added: boolean;
}) {
  const thisYear = Number(today.slice(0, 4));
  // Totals in the business's currency (expenses take it when they are added).
  const own = expenses.filter((e) => e.currencyCode === cur);
  const sum = (list: ExpenseListItem[], key: "amountMinor" | "taxMinor") => list.reduce((s, e) => s + e[key], 0);
  const month = today.slice(0, 7);
  const thisMonth = own.filter((e) => e.spentOn.startsWith(month));
  const yearTotal = sum(own, "amountMinor");

  const byCategory = groupBy(own, (e) => e.category)
    .map(([category, list]) => ({ category, total: sum(list, "amountMinor") }))
    .sort((a, b) => b.total - a.total);
  const top = byCategory[0]?.total ?? 0;

  const byMonth = groupBy(expenses, (e) => e.spentOn.slice(0, 7));
  const addButton = canWrite ? (
    <ButtonLink href={`/o/${orgId}/expenses/new`}>
      <Icon name="plus" className="h-4 w-4" /> <T>Add expense</T>
    </ButtonLink>
  ) : undefined;

  return (
    <>
      <PageHeader title="Expenses" description="What you spend on the business, with the receipt photo." action={ready ? addButton : undefined} />

      {!ready ? (
        <Card>
          <EmptyState
            icon="receipt"
            title="Expenses are almost here"
            description="They switch on with the next database update. Then you can snap receipts and keep every cost in one place."
          />
        </Card>
      ) : (
        <>
          {added ? (
            <div className="mb-4">
              <Alert tone="success">
                Expense saved.{" "}
                <Link href={`/o/${orgId}/expenses/new`} className="font-semibold underline underline-offset-2">
                  <T>Add another</T>
                </Link>
              </Alert>
            </div>
          ) : null}

          <div className="mb-5 grid grid-cols-2 gap-3">
            <div className="animate-enter relative overflow-hidden rounded-2xl hero-panel bg-chrome p-4 text-white shadow-glow" style={stagger(0)}>
              <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase">
                {year === thisYear ? "This month" : `In ${year}`}
              </p>
              <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                <CountUp value={year === thisYear ? sum(thisMonth, "amountMinor") : yearTotal} currency={cur} compact />
              </p>
              <p className="relative mt-0.5 text-xs text-chrome-soft">
                {year === thisYear
                  ? `${thisMonth.length} ${thisMonth.length === 1 ? "expense" : "expenses"}`
                  : `${own.length} ${own.length === 1 ? "expense" : "expenses"}`}
              </p>
            </div>
            <div className="animate-enter relative overflow-hidden rounded-2xl hero-panel bg-chrome p-4 text-white shadow-glow" style={stagger(1)}>
              <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase">VAT paid in {year}</p>
              <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                <CountUp value={sum(own, "taxMinor")} currency={cur} compact />
              </p>
              <p className="relative mt-0.5 text-xs text-chrome-soft">
                {year === thisYear ? `${formatMoney(yearTotal, cur, { compact: true })} spent this year` : "Ask your accountant what you can claim"}
              </p>
            </div>
          </div>

          <nav aria-label="Year" className="mb-4">
            <ul className="flex gap-1.5">
              {[thisYear - 2, thisYear - 1, thisYear].map((y) => (
                <li key={y}>
                  <Link
                    href={`/o/${orgId}/expenses${y === thisYear ? "" : `?year=${y}`}`}
                    aria-current={y === year ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium tabular-nums transition",
                      y === year ? "bg-chrome text-white" : "bg-surface text-ink-soft shadow-soft-sm ring-1 ring-line hover:text-ink",
                    )}
                  >
                    {y}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {expenses.length === 0 ? (
            <Card>
              <EmptyState
                icon="receipt"
                title={year === thisYear ? "No expenses yet" : `No expenses in ${year}`}
                description="Add what you pay for materials, fuel, tools or software. Snap the receipt and it is kept with the cost, ready for your accountant."
                action={year === thisYear ? addButton : undefined}
              />
            </Card>
          ) : (
            <>
              {byCategory.length > 1 ? (
                <Card className="mb-4 p-4 sm:p-5">
                  <h2 className="text-sm font-semibold">Where it went in {year}</h2>
                  <ul className="mt-3 space-y-2.5">
                    {byCategory.slice(0, 5).map((c) => {
                      const meta = categoryMeta(c.category);
                      return (
                        <li key={c.category}>
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="truncate text-ink-soft">{meta.label}</span>
                            <span className="font-medium tabular-nums">{formatMoney(c.total, cur)}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(2, Math.round((c.total / top) * 100))}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ) : null}

              <div className="space-y-4">
                {byMonth.map(([m, list]) => (
                  <section key={m}>
                    <h2 className="mb-2 flex items-baseline justify-between px-1 text-sm">
                      <span className="font-semibold">{monthLabel(m)}</span>
                      <span className="text-ink-soft tabular-nums">{formatMoney(sum(list.filter((e) => e.currencyCode === cur), "amountMinor"), cur)}</span>
                    </h2>
                    <Card className="overflow-hidden">
                      <ul className="divide-y divide-line/70">
                        {list.map((e) => {
                          const meta = categoryMeta(e.category);
                          return (
                            <li key={e.id}>
                              <Link href={`/o/${orgId}/expenses/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
                                  <Icon name={meta.icon} className="h-[18px] w-[18px]" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-medium">{e.supplier}</span>
                                  <span className="block truncate text-sm text-ink-soft">
                                    {dayLabel(e.spentOn)} · {e.description || meta.label}
                                  </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-2">
                                  {e.hasReceipt ? (
                                    <>
                                      <Icon name="image" className="h-4 w-4 text-ink-faint" />
                                      <span className="sr-only">With receipt photo,</span>
                                    </>
                                  ) : null}
                                  <span className="font-semibold tabular-nums">{formatMoney(e.amountMinor, e.currencyCode)}</span>
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </Card>
                  </section>
                ))}
              </div>
              {expenses.length === 500 ? <p className="mt-3 text-sm text-ink-soft"><T>Showing the latest 500. The download has them all.</T></p> : null}

              <section className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
                  <Icon name="list" className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-semibold"><T>For your accountant</T></h2>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    <T>Download your expenses as a spreadsheet (CSV), with VAT and the amount without VAT. Opens in Excel or Google Sheets.</T>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`/o/${orgId}/expenses/export?year=${year}`} download className={buttonClasses("secondary", "sm")}>
                      <Icon name="download" className="h-4 w-4" /> {year}
                    </a>
                    <Link href={`/o/${orgId}/tax${year === thisYear ? "" : `?year=${year}`}`} className={buttonClasses("ghost", "sm")}>
                      Tax summary <Icon name="arrowRight" className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
