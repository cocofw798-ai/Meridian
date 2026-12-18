import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MoneySummary } from "@/components/docs/money-summary";
import { StatusTabs } from "@/components/docs/status-tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { categoryMeta } from "@/modules/expenses/categories";
import type { ExpenseListItem } from "@/modules/expenses/queries";

const CAT_BARS = ["bg-brand-400", "bg-sky-400", "bg-violet-400", "bg-amber-400", "bg-emerald-400"];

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
  moneyIn = null,
  basePath,
}: {
  orgId: string;
  currency: string;
  today: string;
  year: number;
  ready: boolean;
  expenses: ExpenseListItem[];
  canWrite: boolean;
  added: boolean;
  /** Money received on invoices this month; null when unknown. */
  moneyIn?: number | null;
  /** The page's own path, for the year tabs. */
  basePath?: string;
}) {
  basePath ??= `/o/${orgId}/expenses`;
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
  const shownList = year === thisYear ? thisMonth : own;
  const cats = groupBy(shownList, (e) => e.category)
    .map(([category, list]) => ({ category, total: sum(list, "amountMinor") }))
    .sort((a, b) => b.total - a.total);
  const rest = cats.slice(3).reduce((a, c) => a + c.total, 0);
  const shownCats = [...cats.slice(0, 3), ...(rest > 0 ? [{ category: "rest", total: rest }] : [])];
  const missing = expenses.filter((e) => !e.hasReceipt).length;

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

          <MoneySummary
            label={year === thisYear ? "Spent this month" : `Spent in ${year}`}
            totalMinor={year === thisYear ? sum(thisMonth, "amountMinor") : yearTotal}
            currency={cur}
            note={
              <T vars={{ n: shownList.length, vat: formatMoney(sum(shownList, "taxMinor"), cur, { compact: true }) }}>
                {shownList.length === 1 ? "{n} expense · {vat} VAT" : "{n} expenses · {vat} VAT"}
              </T>
            }
            barLabel={shownCats.length ? "Where it went" : "Your costs by category show up here"}
            segments={shownCats.map((c, i) => ({
              key: c.category,
              label: c.category === "rest" ? "Everything else" : categoryMeta(c.category).label,
              value: c.total,
              shown: formatMoney(c.total, cur, { compact: true }),
              bar: CAT_BARS[i] ?? "bg-white/35",
              href: "#months",
            }))}
            side={[
              moneyIn !== null && year === thisYear
                ? {
                    icon: "trendingUp",
                    label: "Paid to you this month",
                    value: formatMoney(moneyIn, cur, { compact: true }),
                    note: (
                      <T vars={{ kept: formatMoney(moneyIn - sum(thisMonth, "amountMinor"), cur, { compact: true }) }}>{"{kept} left after costs"}</T>
                    ),
                  }
                : {
                    icon: "receipt",
                    label: `VAT paid in ${year}`,
                    value: formatMoney(sum(own, "taxMinor"), cur, { compact: true }),
                    note: "Ask your accountant what you can claim",
                  },
              {
                icon: "image",
                label: "Without receipt",
                value: String(missing),
                note: missing ? <T vars={{ year }}>{"in {year}, add the photo"}</T> : "Every receipt is in",
                tone: missing ? "warn" : undefined,
              },
            ]}
          />

          <StatusTabs
            active={String(year)}
            tabs={[thisYear - 2, thisYear - 1, thisYear].map((y) => ({
              key: String(y),
              label: String(y),
              href: `${basePath}${y === thisYear ? "" : `?year=${y}`}`,
            }))}
          />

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
                  <h2 className="text-sm font-semibold"><T vars={{ year }}>{"Where it went in {year}"}</T></h2>
                  <ul className="mt-3 space-y-2.5">
                    {byCategory.slice(0, 5).map((c, i) => {
                      const meta = categoryMeta(c.category);
                      return (
                        <li key={c.category}>
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="truncate text-ink-soft">{meta.label}</span>
                            <span className="font-medium tabular-nums">{formatMoney(c.total, cur)}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div className={cn("animate-grow-x h-full rounded-full", CAT_BARS[i] ?? "bg-ink-faint")} style={{ width: `${Math.max(2, Math.round((c.total / top) * 100))}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ) : null}

              <div id="months" className="space-y-4">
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
                                  ) : (
                                    <span className="rounded-full bg-saffron-50 px-2 py-0.5 text-[11px] font-medium text-saffron-800 ring-1 ring-saffron-200 max-sm:hidden">
                                      <T>No receipt</T>
                                    </span>
                                  )}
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
