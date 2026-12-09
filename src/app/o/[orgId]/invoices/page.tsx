import Link from "next/link";
import { Icon } from "@/components/icons";
import { InvoiceRow } from "@/components/invoices/invoice-row";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import { getInvoiceSummary, listInvoices, parseInvoiceFilter } from "@/modules/invoices/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

const TABS = [
  { key: "all", label: "All" },
  { key: "sent", label: "Unpaid" },
  { key: "overdue", label: "Overdue" },
  { key: "paid", label: "Paid" },
  { key: "draft", label: "Drafts" },
  { key: "void", label: "Void" },
] as const;

export default async function InvoicesPage({ params, searchParams }: PageProps<"/o/[orgId]/invoices">) {
  const { orgId } = await params;
  const { status } = await searchParams;
  const filter = parseInvoiceFilter(status);
  const { role, organization } = await getOrganizationContext(orgId);
  const [invoices, summary] = await Promise.all([listInvoices(orgId, { status: filter }), getInvoiceSummary(orgId)]);
  const canWrite = can.writeInvoices(role);
  const cur = summary.currencyCode;

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Bill the work and keep track of who has paid."
        action={canWrite ? (
          <ButtonLink href={`/o/${orgId}/invoices/new`}><Icon name="plus" className="h-4 w-4" /> New invoice</ButtonLink>
        ) : undefined}
      />

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="animate-enter relative overflow-hidden rounded-2xl bg-chrome p-4 text-white shadow-raised" style={stagger(0)}>
          <div aria-hidden className="absolute -top-10 -right-8 h-28 w-28 rounded-full bg-amber-400/20 blur-2xl" />
          <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase">To be paid</p>
          <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            <CountUp value={summary.unpaidTotalMinor} currency={cur} compact />
          </p>
          <p className={cn("relative mt-0.5 text-xs", summary.overdueCount ? "text-red-300" : "text-chrome-soft")}>
            {summary.overdueCount ? `${summary.overdueCount} overdue` : `${summary.unpaidCount} unpaid`}
          </p>
        </div>
        <div className="animate-enter relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-4 text-white shadow-raised" style={stagger(1)}>
          <div aria-hidden className="absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-white/20 blur-2xl" />
          <p className="relative text-xs font-medium tracking-wide text-brand-50/80 uppercase">Paid this month</p>
          <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            <CountUp value={summary.paidMonthTotalMinor} currency={cur} compact />
          </p>
          <p className="relative mt-0.5 text-xs text-brand-50/80">{summary.paidMonthCount} paid</p>
        </div>
      </div>

      <nav aria-label="Filter by status" className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex gap-1.5">
          {TABS.map((t) => {
            const active = t.key === filter;
            return (
              <li key={t.key}>
                <Link
                  href={`/o/${orgId}/invoices${t.key === "all" ? "" : `?status=${t.key}`}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition",
                    active ? "bg-chrome text-white" : "bg-surface text-ink-soft shadow-card ring-1 ring-line hover:text-ink",
                  )}
                >
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Card className="overflow-hidden">
        {invoices.length === 0 ? (
          <EmptyState
            icon="receipt"
            title={filter === "all" ? "No invoices yet" : "Nothing here"}
            description="Turn an accepted quote into an invoice in one tap, or start a new one. Customers get a link with your payment details."
            action={canWrite && filter === "all" ? (
              <ButtonLink href={`/o/${orgId}/invoices/new`}><Icon name="plus" className="h-4 w-4" /> Create an invoice</ButtonLink>
            ) : undefined}
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {invoices.map((inv, i) => (
              <InvoiceRow key={inv.id} orgId={orgId} invoice={inv} index={i} timeZone={organization.timezone} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
