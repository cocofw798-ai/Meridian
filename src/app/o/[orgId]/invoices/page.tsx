import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { InvoiceRow } from "@/components/invoices/invoice-row";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import { getInvoiceSummary, listInvoices, parseInvoiceFilter } from "@/modules/invoices/queries";
import { todayIn } from "@/modules/invoices/status";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { runInvoiceSchedules } from "@/modules/invoices/queries";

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
  // Pro: repeat invoices that are due become drafts now.
  await runInvoiceSchedules(orgId);
  const [invoices, summary] = await Promise.all([listInvoices(orgId, { status: filter }), getInvoiceSummary(orgId)]);
  const canWrite = can.writeInvoices(role);
  const cur = summary.currencyCode;
  const thisYear = Number(todayIn(organization.timezone).slice(0, 4));

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Bill the work and keep track of who has paid."
        action={canWrite ? (
          <ButtonLink href={`/o/${orgId}/invoices/new`}><Icon name="plus" className="h-4 w-4" /> <T>New invoice</T></ButtonLink>
        ) : undefined}
      />

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="animate-enter relative overflow-hidden rounded-2xl hero-panel bg-chrome p-4 text-white shadow-glow" style={stagger(0)}>
          <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>To be paid</T></p>
          <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            <CountUp value={summary.unpaidTotalMinor} currency={cur} compact />
          </p>
          <p className={cn("relative mt-0.5 text-xs", summary.overdueCount ? "text-red-300" : "text-chrome-soft")}>
            {summary.overdueCount ? `${summary.overdueCount} overdue` : `${summary.unpaidCount} unpaid`}
          </p>
        </div>
        <div className="animate-enter relative overflow-hidden rounded-2xl hero-panel bg-chrome p-4 text-white shadow-glow" style={stagger(1)}>
          <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>Paid this month</T></p>
          <p className="relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            <CountUp value={summary.paidMonthTotalMinor} currency={cur} compact />
          </p>
          <p className="relative mt-0.5 text-xs text-chrome-soft">{summary.paidMonthCount} paid</p>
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
                    active ? "bg-chrome text-white" : "bg-surface text-ink-soft shadow-soft-sm ring-1 ring-line hover:text-ink",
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
              <ButtonLink href={`/o/${orgId}/invoices/new`}><Icon name="plus" className="h-4 w-4" /> <T>Create an invoice</T></ButtonLink>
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

      {filter === "all" && invoices.length > 0 ? (
        <section className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
            <Icon name="list" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold"><T>For your accountant</T></h2>
            <p className="mt-0.5 text-sm text-ink-soft">
              <T>Download your invoices as a spreadsheet (CSV), with net and tax per rate. Opens in Excel or Google Sheets.</T>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[thisYear, thisYear - 1].map((y) => (
                <a key={y} href={`/o/${orgId}/invoices/export?year=${y}`} download className={buttonClasses("secondary", "sm")}>
                  {y}
                </a>
              ))}
              <a href={`/o/${orgId}/invoices/export`} download className={buttonClasses("secondary", "sm")}>
                <T>All invoices</T>
              </a>
              <Link href={`/o/${orgId}/tax`} className={buttonClasses("ghost", "sm")}>
                Tax summary <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
