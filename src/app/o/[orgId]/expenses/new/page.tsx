import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createExpense } from "@/modules/expenses/actions";
import { getCommonTaxRates, listSuppliers } from "@/modules/expenses/queries";
import { todayIn } from "@/modules/invoices/status";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function NewExpensePage({ params }: PageProps<"/o/[orgId]/expenses/new">) {
  const { orgId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  if (!can.writeInvoices(role)) notFound();
  const [taxRates, suppliers] = await Promise.all([getCommonTaxRates(orgId), listSuppliers(orgId)]);
  const today = todayIn(organization.timezone);

  return (
    <>
      <PageHeader title="Add expense" description="Something you paid for the business." />
      <Card className="max-w-xl">
        <CardBody>
          <ExpenseForm
            action={createExpense}
            orgId={orgId}
            currency={organization.currencyCode}
            taxRates={taxRates}
            suppliers={suppliers}
            today={today}
            receipt={null}
            defaults={{ spentOn: today, supplier: "", description: "", category: "materials", amount: "", tax: "" }}
            submitLabel="Save expense"
            cancelHref={`/o/${orgId}/expenses`}
          />
        </CardBody>
      </Card>
    </>
  );
}
