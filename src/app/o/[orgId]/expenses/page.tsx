import { ExpensesOverview } from "@/components/expenses/expenses-overview";
import { can } from "@/lib/permissions";
import { listExpenses } from "@/modules/expenses/queries";
import { todayIn } from "@/modules/invoices/status";
import { getInvoiceSummary } from "@/modules/invoices/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function ExpensesPage({ params, searchParams }: PageProps<"/o/[orgId]/expenses">) {
  const { orgId } = await params;
  const { year: yearParam, added } = await searchParams;
  const { role, organization } = await getOrganizationContext(orgId);
  const today = todayIn(organization.timezone);
  const thisYear = Number(today.slice(0, 4));
  const asked = Number(yearParam);
  const year = Number.isInteger(asked) && asked >= thisYear - 10 && asked <= thisYear ? asked : thisYear;
  const [{ ready, expenses }, money] = await Promise.all([
    listExpenses(orgId, { year }),
    getInvoiceSummary(orgId).catch(() => null),
  ]);

  return (
    <ExpensesOverview
      orgId={orgId}
      currency={organization.currencyCode}
      today={today}
      year={year}
      ready={ready}
      expenses={expenses}
      canWrite={can.writeInvoices(role)}
      added={typeof added === "string"}
      moneyIn={money ? money.paidMonthTotalMinor : null}
    />
  );
}
