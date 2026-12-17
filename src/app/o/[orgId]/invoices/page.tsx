import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { InvoicesListView } from "@/components/invoices/invoices-list-view";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { getInvoiceSummary, listInvoices, parseInvoiceFilter } from "@/modules/invoices/queries";
import { todayIn } from "@/modules/invoices/status";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { runInvoiceSchedules } from "@/modules/invoices/queries";

export default async function InvoicesPage({ params, searchParams }: PageProps<"/o/[orgId]/invoices">) {
  const { orgId } = await params;
  const { status } = await searchParams;
  const filter = parseInvoiceFilter(status);
  const { role, organization } = await getOrganizationContext(orgId);
  // Pro: repeat invoices that are due become drafts now.
  await runInvoiceSchedules(orgId);
  const [invoices, summary] = await Promise.all([listInvoices(orgId, { status: filter }), getInvoiceSummary(orgId)]);
  const canWrite = can.writeInvoices(role);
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

      <InvoicesListView
        d={{
          orgId,
          basePath: `/o/${orgId}/invoices`,
          filter,
          summary,
          invoices,
          timeZone: organization.timezone,
          canWrite,
          thisYear,
          exports: true,
        }}
      />
    </>
  );
}
