import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { formatMoney, formatPercent } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { QuarterSummary, TaxYear } from "@/modules/tax/queries";

const MONTHS = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"];

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-1.5 text-sm", muted && "text-ink-soft")}>
      <dt>{label}</dt>
      <dd className={cn("tabular-nums", strong ? "font-semibold text-ink" : "font-medium")}>{value}</dd>
    </div>
  );
}

/** VAT to pay (positive) or to get back (negative), and what it is made of. */
function Balance({ q, cur, size = "md" }: { q: Pick<QuarterSummary, "salesTaxMinor" | "expensesTaxMinor">; cur: string; size?: "md" | "lg" }) {
  const balance = q.salesTaxMinor - q.expensesTaxMinor;
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">{balance < 0 ? "VAT to get back" : "VAT to pay"}</p>
      <p className={cn("mt-0.5 font-semibold tracking-tight tabular-nums", size === "lg" ? "text-3xl" : "text-2xl", balance < 0 && "text-brand-700")}>
        {formatMoney(Math.abs(balance), cur)}
      </p>
    </div>
  );
}

function Quarter({ q, cur, state, index }: { q: QuarterSummary; cur: string; state: "past" | "now" | "future"; index: number }) {
  const result = q.salesNetMinor - q.expensesNetMinor;
  const empty = q.invoiceCount + q.creditNoteCount + q.expenseCount === 0;
  return (
    <Card className={cn("animate-enter p-4 sm:p-5", state === "now" && "ring-2 ring-brand-500/60")} style={stagger(index)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">
          Q{q.quarter} <span className="font-normal text-ink-soft">· {MONTHS[q.quarter - 1]}</span>
        </h2>
        {state === "now" ? (
          <Badge tone="green" dot>
            <T>Now</T>
          </Badge>
        ) : state === "future" ? (
          <Badge tone="neutral"><T>Not started</T></Badge>
        ) : null}
      </div>

      {state === "future" && empty ? (
        <p className="mt-3 text-sm text-ink-soft"><T>Nothing yet.</T></p>
      ) : (
        <>
          <div className="mt-3">
            <Balance q={q} cur={cur} />
          </div>
          <dl className="mt-3 divide-y divide-line/70 border-t border-line/70">
            <Row label="Sales without VAT" value={formatMoney(q.salesNetMinor, cur)} />
            <Row label="VAT you charged" value={formatMoney(q.salesTaxMinor, cur)} />
            <Row label="VAT on expenses" value={`− ${formatMoney(q.expensesTaxMinor, cur)}`} />
            <Row label="Expenses without VAT" value={formatMoney(q.expensesNetMinor, cur)} muted />
            <Row label="Sales minus expenses" value={formatMoney(result, cur)} strong />
          </dl>
          <p className="mt-2 text-xs text-ink-soft">
            {q.invoiceCount} {q.invoiceCount === 1 ? "invoice" : "invoices"}
            {q.creditNoteCount ? `, ${q.creditNoteCount} ${q.creditNoteCount === 1 ? "credit note" : "credit notes"}` : ""}, {q.expenseCount}{" "}
            {q.expenseCount === 1 ? "expense" : "expenses"}
          </p>
          {q.byRate.length ? (
            <details className="group mt-2">
              <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
                Sales by VAT rate
                <Icon name="chevronRight" className="h-4 w-4 transition-transform group-open:rotate-90" />
              </summary>
              <table className="mt-1 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-soft">
                    <th className="py-1 font-medium"><T>Rate</T></th>
                    <th className="py-1 text-right font-medium"><T>Without VAT</T></th>
                    <th className="py-1 text-right font-medium"><T>VAT</T></th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {q.byRate.map((l) => (
                    <tr key={l.rateBp} className="border-t border-line/70">
                      <td className="py-1.5">{l.rateBp === 0 ? "0% / none" : formatPercent(l.rateBp)}</td>
                      <td className="py-1.5 text-right">{formatMoney(l.netMinor, cur)}</td>
                      <td className="py-1.5 text-right">{formatMoney(l.taxMinor, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ) : null}
        </>
      )}
    </Card>
  );
}

/** The tax page: each quarter's VAT balance and result, and the year in total. */
export function TaxYearView({ orgId, data, today }: { orgId: string; data: TaxYear; today: string }) {
  const cur = data.currencyCode;
  const thisYear = Number(today.slice(0, 4));
  const nowQuarter = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1;
  const total = data.quarters.reduce(
    (t, q) => ({
      salesNetMinor: t.salesNetMinor + q.salesNetMinor,
      salesTaxMinor: t.salesTaxMinor + q.salesTaxMinor,
      expensesNetMinor: t.expensesNetMinor + q.expensesNetMinor,
      expensesTaxMinor: t.expensesTaxMinor + q.expensesTaxMinor,
    }),
    { salesNetMinor: 0, salesTaxMinor: 0, expensesNetMinor: 0, expensesTaxMinor: 0 },
  );
  const stateOf = (q: number): "past" | "now" | "future" =>
    data.year < thisYear || (data.year === thisYear && q < nowQuarter) ? "past" : data.year === thisYear && q === nowQuarter ? "now" : "future";
  // The current quarter first: it's the one people check.
  const order = data.year === thisYear ? [...data.quarters].sort((a, b) => (a.quarter === nowQuarter ? -1 : b.quarter === nowQuarter ? 1 : b.quarter - a.quarter)) : data.quarters;

  return (
    <>
      <PageHeader title="Tax summary" description="Your VAT and results per quarter, from your invoices and expenses." />

      <nav aria-label="Year" className="mb-4">
        <ul className="flex gap-1.5">
          {[thisYear - 2, thisYear - 1, thisYear].map((y) => (
            <li key={y}>
              <Link
                href={`/o/${orgId}/tax${y === thisYear ? "" : `?year=${y}`}`}
                aria-current={y === data.year ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium tabular-nums transition",
                  y === data.year ? "bg-chrome text-white" : "bg-surface text-ink-soft shadow-soft-sm ring-1 ring-line hover:text-ink",
                )}
              >
                {y}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className="animate-enter relative mb-4 overflow-hidden rounded-2xl hero-panel bg-chrome p-5 text-white shadow-glow">
        <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase">{data.year === thisYear ? "This year so far" : `All of ${data.year}`}</p>
        <div className="relative mt-2 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-chrome-soft"><T>Sales without VAT</T></p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{formatMoney(total.salesNetMinor, cur, { compact: true })}</p>
          </div>
          <div>
            <p className="text-xs text-chrome-soft"><T>Sales minus expenses</T></p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">
              {formatMoney(total.salesNetMinor - total.expensesNetMinor, cur, { compact: true })}
            </p>
          </div>
          <div>
            <p className="text-xs text-chrome-soft"><T>VAT you charged</T></p>
            <p className="mt-0.5 font-semibold tabular-nums">{formatMoney(total.salesTaxMinor, cur)}</p>
          </div>
          <div>
            <p className="text-xs text-chrome-soft"><T>VAT on expenses</T></p>
            <p className="mt-0.5 font-semibold tabular-nums">{formatMoney(total.expensesTaxMinor, cur)}</p>
          </div>
        </div>
      </section>

      {!data.expensesReady ? (
        <p className="mb-4 rounded-xl border border-line bg-muted px-3.5 py-3 text-sm text-ink-soft">
          <T>Expenses switch on with the next database update. Until then this shows your sales only.</T>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {order.map((q, i) => (
          <Quarter key={q.quarter} q={q} cur={cur} state={stateOf(q.quarter)} index={i} />
        ))}
      </div>

      <section className="mt-6 space-y-3 rounded-2xl border border-line bg-surface p-4 text-sm text-ink-soft sm:p-5">
        <p>
          <span className="font-medium text-ink"><T>How this is counted.</T></span> Invoices count in the quarter of their invoice date, paid or not.
          Credit notes are taken off in the quarter they were issued. Drafts and void invoices are left out. Expenses count by the date you paid.
          {data.otherCurrencyCount ? ` ${data.otherCurrencyCount} in another currency than ${cur} are left out.` : ""}
        </p>
        <p>
          <T>This is an overview to help you prepare, not tax advice. Rules differ per country and situation: your accountant or tax office has the final
          word.</T>
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <a href={`/o/${orgId}/invoices/export?year=${data.year}`} download className={buttonClasses("secondary", "sm")}>
            <Icon name="download" className="h-4 w-4" /> Invoices {data.year}
          </a>
          {data.expensesReady ? (
            <a href={`/o/${orgId}/expenses/export?year=${data.year}`} download className={buttonClasses("secondary", "sm")}>
              <Icon name="download" className="h-4 w-4" /> Expenses {data.year}
            </a>
          ) : null}
        </div>
      </section>
    </>
  );
}
