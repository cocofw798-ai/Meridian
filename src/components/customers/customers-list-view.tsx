import Link from "next/link";
import type { ReactNode } from "react";
import { MoneySummary, type Segment } from "@/components/docs/money-summary";
import { StatusTabs } from "@/components/docs/status-tabs";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { CustomerFilter, CustomerRow as Row, CustomerSummary } from "@/modules/contacts/money";

export type CustomersListData = {
  orgId: string;
  basePath: string;
  filter: CustomerFilter;
  search: string;
  summary: CustomerSummary;
  rows: Row[];
  currency: string;
  canWrite: boolean;
  /** Link the top customers in the bar to their pages (off in the demo). */
  linkTop: boolean;
};

const TOP_BARS = ["bg-brand-400", "bg-sky-400", "bg-violet-400"];

function lastDate(iso: string) {
  return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short" });
}

const DOTS = { brick: "bg-brick-500", saffron: "bg-saffron-500", brand: "bg-brand-500", sky: "bg-sky-500" };

function Chip({ tone, children }: { tone: "brick" | "saffron" | "brand" | "sky"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1",
        tone === "brick" && "bg-brick-50 text-brick-700 ring-brick-200",
        tone === "saffron" && "bg-saffron-50 text-saffron-800 ring-saffron-200",
        tone === "brand" && "bg-brand-50 text-brand-700 ring-brand-200",
        tone === "sky" && "bg-sky-50 text-sky-800 ring-sky-200",
      )}
    >
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", DOTS[tone])} />
      {children}
    </span>
  );
}

function CustomerRow({ orgId, row, index, currency, isNew }: { orgId: string; row: Row; index: number; currency: string; isNew: boolean }) {
  const contact = [row.email, row.phone].filter(Boolean).join(" · ");
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link
        href={`/o/${orgId}/customers/${row.id}`}
        className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5"
      >
        <Avatar name={row.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{row.name}</p>
          <p className="mt-0.5 truncate text-sm text-ink-soft">{contact || <T>No contact details</T>}</p>
          {row.owedMinor > 0 || row.openQuotes > 0 || isNew ? (
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {row.overdueMinor > 0 ? (
                <Chip tone="brick">
                  <T vars={{ amount: formatMoney(row.overdueMinor, currency) }}>{"{amount} overdue"}</T>
                </Chip>
              ) : row.owedMinor > 0 ? (
                <Chip tone="saffron">
                  <T vars={{ amount: formatMoney(row.owedMinor, currency) }}>{"Owes {amount}"}</T>
                </Chip>
              ) : null}
              {row.openQuotes > 0 ? (
                <Chip tone="brand">
                  <T vars={{ amount: formatMoney(row.openQuotesMinor, currency) }}>{"Quote out {amount}"}</T>
                </Chip>
              ) : null}
              {isNew ? (
                <Chip tone="sky">
                  <T>New</T>
                </Chip>
              ) : null}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
          {row.paidMinor > 0 ? (
            <>
              <span className="font-semibold tabular-nums">{formatMoney(row.paidMinor, currency)}</span>
              <span className="text-xs text-ink-faint">
                {row.invoiceCount === 1 ? <T>1 invoice</T> : <T vars={{ n: row.invoiceCount }}>{"{n} invoices"}</T>}
              </span>
            </>
          ) : (
            <span className="text-xs text-ink-faint">
              <T vars={{ date: lastDate(row.lastActivity) }}>{"Last {date}"}</T>
            </span>
          )}
        </div>
        <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 max-sm:hidden" />
      </Link>
    </li>
  );
}

/** The customers list: who brings in the money up top, filter tabs, then everyone. */
export function CustomersListView({ d, searchBox }: { d: CustomersListData; searchBox?: ReactNode }) {
  const { summary: s, filter, basePath, orgId, currency: cur } = d;
  const href = (k: string) => {
    const q = new URLSearchParams();
    if (k !== "all") q.set("status", k);
    if (d.search) q.set("q", d.search);
    const qs = q.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const topSum = s.top.reduce((a, t) => a + t.paidMinor, 0);
  const rest = Math.max(0, s.paidMinor - topSum);
  const segments: Segment[] = [
    ...s.top.map((t, i) => ({
      key: t.id,
      label: t.name,
      value: t.paidMinor,
      shown: formatMoney(t.paidMinor, cur, { compact: true }),
      bar: TOP_BARS[i],
      href: d.linkTop ? `/o/${orgId}/customers/${t.id}` : href("repeat"),
    })),
    ...(rest > 0 ? [{ key: "rest", label: "Everyone else", value: rest, shown: formatMoney(rest, cur, { compact: true }), bar: "bg-white/35", href: href("all") }] : []),
  ];

  return (
    <>
      <MoneySummary
        label="Earned from customers"
        totalMinor={s.paidMinor}
        currency={cur}
        note={<T vars={{ n: s.total }}>{s.total === 1 ? "{n} customer" : "{n} customers"}</T>}
        barLabel={s.top.length ? "Who it came from" : "Paid invoices show up here"}
        segments={segments}
        side={[
          {
            icon: "clock",
            label: "Owed to you",
            value: formatMoney(s.owedMinor, cur, { compact: true }),
            note: s.owesCount ? (
              <T vars={{ n: s.owesCount }}>{s.owesCount === 1 ? "{n} customer" : "{n} customers"}</T>
            ) : (
              "Nobody owes you"
            ),
            tone: s.overdueMinor > 0 ? "warn" : undefined,
          },
          {
            icon: "quote",
            label: "Quotes out",
            value: formatMoney(s.openQuotesMinor, cur, { compact: true }),
            note: <T vars={{ n: s.quotedCount }}>{s.quotedCount === 1 ? "{n} customer" : "{n} customers"}</T>,
          },
        ]}
      />

      {searchBox}

      <StatusTabs
        active={filter}
        tabs={[
          { key: "all", label: "All", href: href("all"), count: s.total },
          { key: "owes", label: "Owe you", href: href("owes"), count: s.owesCount, dot: "bg-saffron-500" },
          { key: "quoted", label: "Quote out", href: href("quoted"), count: s.quotedCount, dot: "bg-brand-500" },
          { key: "repeat", label: "Repeat", href: href("repeat"), count: s.repeatCount, dot: "bg-violet-500" },
          { key: "new", label: "New", href: href("new"), count: s.newCount, dot: "bg-sky-500" },
        ]}
      />

      <Card className="overflow-hidden">
        {d.rows.length === 0 ? (
          d.search ? (
            <EmptyState title="No matches" description={`No customers match “${d.search}”.`} />
          ) : filter !== "all" ? (
            <EmptyState title="Nothing here" description="No customers in this group right now." />
          ) : (
            <EmptyState
              icon="customers"
              title="No customers yet"
              description={d.canWrite ? "Add the people you do business with to keep their details in one place." : "Nobody has added customers yet."}
              action={
                d.canWrite ? (
                  <ButtonLink href={`/o/${orgId}/customers/new`}>
                    <Icon name="plus" className="h-4 w-4" /> <T>Add customer</T>
                  </ButtonLink>
                ) : undefined
              }
            />
          )
        ) : (
          <ul key={filter} className="divide-y divide-line/70">
            {d.rows.map((row, i) => (
              <CustomerRow key={row.id} orgId={orgId} row={row} index={i} currency={cur} isNew={row.createdAt >= s.newSince} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
