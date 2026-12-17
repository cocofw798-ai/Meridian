import Link from "next/link";
import { T } from "@/components/i18n/lang-provider";
import { MoneySummary } from "@/components/docs/money-summary";
import { StatusTabs } from "@/components/docs/status-tabs";
import { Icon } from "@/components/icons";
import { InvoiceRow } from "@/components/invoices/invoice-row";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMoney } from "@/lib/money";
import type { InvoiceFilter, InvoiceListItem, InvoiceSummary } from "@/modules/invoices/queries";

export type InvoicesListData = {
  orgId: string;
  basePath: string;
  filter: InvoiceFilter;
  summary: InvoiceSummary;
  invoices: InvoiceListItem[];
  timeZone: string;
  canWrite: boolean;
  thisYear: number;
  /** Show the accountant downloads (off in the demo). */
  exports: boolean;
};

/** The invoices list: what's still out up top, status tabs, then the invoices. */
export function InvoicesListView({ d }: { d: InvoicesListData }) {
  const { summary: s, filter, basePath, orgId } = d;
  const cur = s.currencyCode;
  const href = (k: string) => (k === "all" ? basePath : `${basePath}?status=${k}`);
  const notDue = Math.max(0, s.unpaidTotalMinor - s.overdueTotalMinor);

  return (
    <>
      <MoneySummary
        label="To be paid"
        totalMinor={s.unpaidTotalMinor}
        currency={cur}
        note={<T vars={{ n: s.unpaidCount }}>{s.unpaidCount === 1 ? "{n} unpaid invoice" : "{n} unpaid invoices"}</T>}
        barLabel="Of what's still out"
        segments={[
          { key: "overdue", label: "Overdue", value: s.overdueTotalMinor, shown: formatMoney(s.overdueTotalMinor, cur), bar: "bg-brick-400", href: href("overdue") },
          { key: "sent", label: "Not due yet", value: notDue, shown: formatMoney(notDue, cur), bar: "bg-saffron-400", href: href("sent") },
        ]}
        side={[
          {
            icon: "check",
            label: "Paid this month",
            value: formatMoney(s.paidMonthTotalMinor, cur, { compact: true }),
            note: <T vars={{ n: s.paidMonthCount }}>{"{n} paid"}</T>,
          },
          {
            icon: "clock",
            label: "Overdue",
            value: String(s.overdueCount),
            note: s.overdueCount ? formatMoney(s.overdueTotalMinor, cur, { compact: true }) : "All on time",
            tone: s.overdueCount ? "warn" : undefined,
          },
        ]}
      />

      <StatusTabs
        active={filter}
        tabs={[
          { key: "all", label: "All", href: href("all") },
          { key: "sent", label: "Unpaid", href: href("sent"), count: s.unpaidCount, dot: "bg-saffron-500" },
          { key: "overdue", label: "Overdue", href: href("overdue"), count: s.overdueCount, dot: "bg-brick-500" },
          { key: "paid", label: "Paid", href: href("paid"), dot: "bg-brand-500" },
          { key: "draft", label: "Drafts", href: href("draft"), count: s.draftCount, dot: "bg-ink-faint" },
          { key: "void", label: "Void", href: href("void") },
        ]}
      />

      <Card className="overflow-hidden">
        {d.invoices.length === 0 ? (
          <EmptyState
            icon="receipt"
            title={filter === "all" ? "No invoices yet" : "Nothing here"}
            description="Turn an accepted quote into an invoice in one tap, or start a new one. Customers get a link with your payment details."
            action={
              d.canWrite && filter === "all" ? (
                <ButtonLink href={`/o/${orgId}/invoices/new`}>
                  <Icon name="plus" className="h-4 w-4" /> <T>Create an invoice</T>
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <ul key={filter} className="divide-y divide-line/70">
            {d.invoices.map((inv, i) => (
              <InvoiceRow key={inv.id} orgId={orgId} invoice={inv} index={i} timeZone={d.timeZone} />
            ))}
          </ul>
        )}
      </Card>

      {d.exports && filter === "all" && d.invoices.length > 0 ? (
        <section className="mt-6 flex items-start gap-3 rounded-3xl border border-line bg-surface p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
            <Icon name="list" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold"><T>For your accountant</T></h2>
            <p className="mt-0.5 text-sm text-ink-soft">
              <T>Download your invoices as a spreadsheet (CSV), with net and tax per rate. Opens in Excel or Google Sheets.</T>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[d.thisYear, d.thisYear - 1].map((y) => (
                <a key={y} href={`/o/${orgId}/invoices/export?year=${y}`} download className={buttonClasses("secondary", "sm")}>
                  {y}
                </a>
              ))}
              <a href={`/o/${orgId}/invoices/export`} download className={buttonClasses("secondary", "sm")}>
                <T>All invoices</T>
              </a>
              <Link href={`/o/${orgId}/tax`} className={buttonClasses("ghost", "sm")}>
                <T>Tax summary</T> <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
