import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { listContacts } from "@/modules/contacts/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function CustomersPage({ params, searchParams }: PageProps<"/o/[orgId]/customers">) {
  const { orgId } = await params;
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const { role } = await getOrganizationContext(orgId);
  const contacts = await listContacts(orgId, search);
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

      <form role="search" className="relative mb-4">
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

      <Card>
        {contacts.length === 0 ? (
          search ? (
            <EmptyState title="No matches" description={`No customers match “${search}”.`} />
          ) : (
            <EmptyState
              icon="customers"
              title="No customers yet"
              description={canWrite ? "Add the people you do business with to keep their details in one place." : "Nobody has added customers yet."}
              action={canWrite ? <ButtonLink href={`/o/${orgId}/customers/new`}><Icon name="plus" className="h-4 w-4" /> <T>Add customer</T></ButtonLink> : undefined}
            />
          )
        ) : (
          <ul className="divide-y divide-line/70">
            {contacts.map((c) => (
              <li key={c.id}>
                <Link href={`/o/${orgId}/customers/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                  <Avatar name={c.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-sm text-ink-soft">
                      {[c.email, c.phone].filter(Boolean).join(" · ") || "No contact details"}
                    </span>
                  </span>
                  <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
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
