import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { PageHeader } from "@/components/ui/page-header";
import { formatMoney, minorToInput } from "@/lib/money";
import { can } from "@/lib/permissions";
import { deleteExpense, updateExpense } from "@/modules/expenses/actions";
import { categoryMeta } from "@/modules/expenses/categories";
import { getCommonTaxRates, getExpense, listSuppliers } from "@/modules/expenses/queries";
import { todayIn } from "@/modules/invoices/status";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function ExpensePage({ params }: PageProps<"/o/[orgId]/expenses/[expenseId]">) {
  const { orgId, expenseId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const expense = await getExpense(orgId, expenseId);
  const canWrite = can.writeInvoices(role);
  const [taxRates, suppliers] = canWrite ? await Promise.all([getCommonTaxRates(orgId), listSuppliers(orgId)]) : [[], []];
  const meta = categoryMeta(expense.category);
  const cur = expense.currencyCode;
  const day = new Date(`${expense.spentOn}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <Link href={`/o/${orgId}/expenses`} className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Expenses</T>
      </Link>
      <PageHeader title={expense.supplier} description={`${meta.label} · ${day}`} />

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-4">
          <section className="relative overflow-hidden rounded-2xl hero-panel bg-chrome p-5 text-white shadow-glow">
            <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>Paid</T></p>
            <p className="relative mt-1 text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(expense.amountMinor, cur)}</p>
            <p className="relative mt-1 text-sm text-chrome-soft tabular-nums">
              {expense.taxMinor > 0
                ? `${formatMoney(expense.taxMinor, cur)} VAT · ${formatMoney(expense.amountMinor - expense.taxMinor, cur)} without VAT`
                : "No VAT on this one"}
            </p>
            {expense.description ? <p className="relative mt-3 text-sm text-white/90">{expense.description}</p> : null}
          </section>

          {canWrite ? (
            <Card>
              <CardHeader title="Edit" />
              <CardBody>
                <ExpenseForm
                  action={updateExpense}
                  orgId={orgId}
                  expenseId={expense.id}
                  currency={cur}
                  taxRates={taxRates}
                  suppliers={suppliers}
                  today={todayIn(organization.timezone)}
                  receipt={expense.receipt}
                  defaults={{
                    spentOn: expense.spentOn,
                    supplier: expense.supplier,
                    description: expense.description ?? "",
                    category: expense.category,
                    amount: minorToInput(expense.amountMinor, cur),
                    tax: expense.taxMinor ? minorToInput(expense.taxMinor, cur) : "",
                  }}
                  submitLabel="Save changes"
                />
              </CardBody>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Receipt" />
            <CardBody>
              {expense.receipt ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={expense.receipt} alt={`Receipt from ${expense.supplier}`} className="w-full rounded-xl border border-line bg-white" />
              ) : (
                <p className="text-sm text-ink-soft">{canWrite ? "No photo yet. Add one with Edit." : "No photo."}</p>
              )}
            </CardBody>
          </Card>

          {canWrite ? (
            <Confirm label="Delete expense">
              <ActionForm action={deleteExpense} className="space-y-2">
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="expenseId" value={expense.id} />
                <p className="text-sm text-ink-soft"><T>The expense and its receipt photo are removed for good.</T></p>
                <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…">
                  <T>Yes, delete it</T>
                </SubmitButton>
              </ActionForm>
            </Confirm>
          ) : null}
        </div>
      </div>
    </>
  );
}
