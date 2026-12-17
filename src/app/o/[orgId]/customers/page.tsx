import { T } from "@/components/i18n/lang-provider";
import { CustomersListView } from "@/components/customers/customers-list-view";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { buildCustomerList, parseCustomerFilter } from "@/modules/contacts/money";
import { listContacts, listCustomerMoney } from "@/modules/contacts/queries";
import { todayIn } from "@/modules/invoices/status";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function CustomersPage({ params, searchParams }: PageProps<"/o/[orgId]/customers">) {
  const { orgId } = await params;
  const { q, status } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const filter = parseCustomerFilter(status);
  const { role, organization } = await getOrganizationContext(orgId);
  const [contacts, money] = await Promise.all([listContacts(orgId, search), listCustomerMoney(orgId)]);
  const { rows, summary } = buildCustomerList(contacts, money.invoices, money.quotes, todayIn(organization.timezone), filter);
  const canWrite = can.writeContacts(role);

  return (
    <>
      <PageHeader
        title="Customers"
        description="People and businesses you work with."
        action={
          canWrite ? (
            <div className="flex gap-2">
              <ButtonLink href={`/o/${orgId}/customers/import`} variant="secondary"><Icon name="download" className="h-4 w-4" /> <T>Import</T></ButtonLink>
              <ButtonLink href={`/o/${orgId}/customers/new`}><Icon name="plus" className="h-4 w-4" /> <T>Add customer</T></ButtonLink>
            </div>
          ) : undefined
        }
      />

      <CustomersListView
        d={{ orgId, basePath: `/o/${orgId}/customers`, filter, search, summary, rows, currency: organization.currencyCode, canWrite, linkTop: true }}
        searchBox={
          <form role="search" className="relative mb-4">
            {filter !== "all" ? <input type="hidden" name="status" value={filter} /> : null}
            <label htmlFor="q" className="sr-only"><T>Search customers</T></label>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={search}
              placeholder="Search name, email or phone"
              className="block min-h-12 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-base transition-[border-color,box-shadow] focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none sm:text-sm"
            />
          </form>
        }
      />
      {contacts.length === 200 ? <p className="mt-3 text-sm text-ink-soft"><T>Showing the first 200. Use search to narrow down.</T></p> : null}
      {contacts.length > 0 && !search ? (
        <a
          href={`/o/${orgId}/customers/export`}
          download
          className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-ink-soft hover:text-ink"
        >
          <Icon name="download" className="h-4 w-4" /> <T>Download all customers (CSV)</T>
        </a>
      ) : null}
    </>
  );
}
