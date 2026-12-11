import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { QuoteRow } from "@/components/quotes/quote-row";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { countQuotesByStatus, getQuoteSummary, listQuotes, parseQuoteFilter } from "@/modules/quotes/queries";
import { QUOTE_STATUSES } from "@/modules/quotes/schema";
import { QUOTE_STATUS_META } from "@/modules/quotes/status";

export default async function QuotesPage({ params, searchParams }: PageProps<"/o/[orgId]/quotes">) {
  const { orgId } = await params;
  const { status } = await searchParams;
  const filter = parseQuoteFilter(status);
  const { role, organization } = await getOrganizationContext(orgId);
  const [quotes, counts, summary] = await Promise.all([
    listQuotes(orgId, { status: filter }),
    countQuotesByStatus(orgId),
    getQuoteSummary(orgId),
  ]);
  const canWrite = can.writeQuotes(role);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = [
    { key: "all", label: "All", count: total },
    ...QUOTE_STATUSES.map((s) => ({ key: s, label: QUOTE_STATUS_META[s].label, count: counts[s] })),
  ];

  return (
    <>
      <PageHeader
        title="Quotes"
        description="Price the job, send a link, get a yes."
        action={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/o/${orgId}/quotes/templates`} variant="secondary">
                <Icon name="repeat" className="h-4 w-4" /> <T>Templates</T>
              </ButtonLink>
              <ButtonLink href={`/o/${orgId}/quotes/new`}>
                <Icon name="plus" className="h-4 w-4" /> <T>New quote</T>
              </ButtonLink>
            </div>
          ) : undefined
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="animate-enter relative overflow-hidden rounded-2xl bg-chrome p-4 text-white shadow-glow" style={stagger(0)}>
          <div aria-hidden className="absolute -top-10 -right-8 h-28 w-28 rounded-full bg-amber-400/20 blur-2xl" />
          <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>Waiting on customers</T></p>
          <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            <CountUp value={summary.openTotalMinor} currency={summary.currencyCode} compact />
          </p>
          <p className="relative mt-0.5 text-xs text-chrome-soft">{summary.openCount} sent {summary.openCount === 1 ? "quote" : "quotes"}</p>
        </div>
        <div className="animate-enter relative overflow-hidden rounded-2xl hero-panel bg-chrome p-4 text-white shadow-glow" style={stagger(1)}>
          <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>Won this month</T></p>
          <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            <CountUp value={summary.wonMonthTotalMinor} currency={summary.currencyCode} compact />
          </p>
          <p className="relative mt-0.5 text-xs text-chrome-soft">{summary.wonMonthCount} accepted</p>
        </div>
      </div>

      <nav aria-label="Filter by status" className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex gap-1.5">
          {tabs.map((t) => {
            const active = t.key === filter;
            return (
              <li key={t.key}>
                <Link
                  href={`/o/${orgId}/quotes${t.key === "all" ? "" : `?status=${t.key}`}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition",
                    active ? "bg-chrome text-white" : "bg-surface text-ink-soft shadow-soft-sm ring-1 ring-line hover:text-ink",
                  )}
                >
                  {t.label}
                  <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-white/15" : "bg-muted")}>{t.count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Card className="overflow-hidden">
        {quotes.length === 0 ? (
          <EmptyState
            icon="quote"
            title={filter === "all" ? "No quotes yet" : `No ${QUOTE_STATUS_META[filter].label.toLowerCase()} quotes`}
            description="Add the work and prices, send the customer a link, and they can accept it from their phone."
            action={canWrite && filter === "all" ? (
              <ButtonLink href={`/o/${orgId}/quotes/first`}><Icon name="plus" className="h-4 w-4" /> <T>Create your first quote</T></ButtonLink>
            ) : undefined}
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {quotes.map((q, i) => (
              <QuoteRow key={q.id} orgId={orgId} quote={q} index={i} timeZone={organization.timezone} />
            ))}
          </ul>
        )}
      </Card>
      {quotes.length > 0 && filter === "all" ? (
        <a
          href={`/o/${orgId}/quotes/export`}
          download
          className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-ink-soft hover:text-ink"
        >
          <Icon name="download" className="h-4 w-4" /> <T>Download all quotes (CSV)</T>
        </a>
      ) : null}
    </>
  );
}
