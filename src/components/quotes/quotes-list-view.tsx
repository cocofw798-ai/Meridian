import { T } from "@/components/i18n/lang-provider";
import { MoneySummary } from "@/components/docs/money-summary";
import { StatusTabs } from "@/components/docs/status-tabs";
import { Icon } from "@/components/icons";
import { QuoteRow } from "@/components/quotes/quote-row";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMoney } from "@/lib/money";
import type { QuoteStatus } from "@/lib/types";
import type { QuoteFilter, QuoteListItem, QuoteSummary } from "@/modules/quotes/queries";
import { QUOTE_STATUSES } from "@/modules/quotes/schema";
import { QUOTE_STATUS_META } from "@/modules/quotes/status";

export type QuotesListData = {
  orgId: string;
  /** Where the status tabs point: the real list or the demo. */
  basePath: string;
  filter: QuoteFilter;
  counts: Record<QuoteStatus, number>;
  summary: QuoteSummary;
  quotes: QuoteListItem[];
  timeZone: string;
  canWrite: boolean;
  /** CSV download, or null to hide it. */
  exportHref: string | null;
};

const DOT: Record<QuoteStatus, string> = {
  draft: "bg-white/35",
  sent: "bg-saffron-400",
  accepted: "bg-brand-400",
  declined: "bg-brick-400",
};

const TAB_DOT: Record<QuoteStatus, string> = {
  draft: "bg-ink-faint",
  sent: "bg-saffron-500",
  accepted: "bg-brand-500",
  declined: "bg-brick-500",
};

/** The quotes list: money up top, status tabs, then the quotes. */
export function QuotesListView({ d }: { d: QuotesListData }) {
  const { summary, counts, filter, basePath } = d;
  const cur = summary.currencyCode;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const href = (k: string) => (k === "all" ? basePath : `${basePath}?status=${k}`);
  const decided = counts.accepted + counts.declined;

  return (
    <>
      <MoneySummary
        label="Waiting on customers"
        totalMinor={summary.openTotalMinor}
        currency={cur}
        note={<T vars={{ n: summary.openCount }}>{summary.openCount === 1 ? "{n} sent quote" : "{n} sent quotes"}</T>}
        barLabel="Where your quotes stand"
        segments={QUOTE_STATUSES.map((s) => ({
          key: s,
          label: s === "draft" ? "Drafts" : QUOTE_STATUS_META[s].label,
          value: counts[s],
          shown: String(counts[s]),
          bar: DOT[s],
          href: href(s),
        }))}
        side={[
          {
            icon: "check",
            label: "Won this month",
            value: formatMoney(summary.wonMonthTotalMinor, cur, { compact: true }),
            note: <T vars={{ n: summary.wonMonthCount }}>{"{n} accepted"}</T>,
          },
          {
            icon: "trendingUp",
            label: "Win rate",
            value: decided ? `${Math.round((counts.accepted / decided) * 100)}%` : "—",
            note: decided ? <T vars={{ n: counts.accepted, total: decided }}>{"{n} of {total} answered quotes"}</T> : "No answers yet",
          },
        ]}
      />

      <StatusTabs
        active={filter}
        tabs={[
          { key: "all", label: "All", count: total, href: href("all") },
          ...QUOTE_STATUSES.map((s) => ({ key: s, label: QUOTE_STATUS_META[s].label, count: counts[s], href: href(s), dot: TAB_DOT[s] })),
        ]}
      />

      <Card className="overflow-hidden">
        {d.quotes.length === 0 ? (
          <EmptyState
            icon="quote"
            title={filter === "all" ? "No quotes yet" : `No ${QUOTE_STATUS_META[filter].label.toLowerCase()} quotes`}
            description="Add the work and prices, send the customer a link, and they can accept it from their phone."
            action={
              d.canWrite && filter === "all" ? (
                <ButtonLink href={`/o/${d.orgId}/quotes/first`}>
                  <Icon name="plus" className="h-4 w-4" /> <T>Create your first quote</T>
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <ul key={filter} className="divide-y divide-line/70">
            {d.quotes.map((q, i) => (
              <QuoteRow key={q.id} orgId={d.orgId} quote={q} index={i} timeZone={d.timeZone} />
            ))}
          </ul>
        )}
      </Card>
      {d.exportHref && d.quotes.length > 0 && filter === "all" ? (
        <a href={d.exportHref} download className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
          <Icon name="download" className="h-4 w-4" /> <T>Download all quotes (CSV)</T>
        </a>
      ) : null}
    </>
  );
}
