import Link from "next/link";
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
        action={canWrite ? <ButtonLink href={`/o/${orgId}/customers/new`}>Add customer</ButtonLink> : undefined}
      />

      <form role="search" className="mb-4 flex gap-2">
        <label htmlFor="q" className="sr-only">Search customers</label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Search by name, email or phone"
          className="block min-h-11 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-base sm:text-sm"
        />
        <button type="submit" className="min-h-11 rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:bg-muted">
          Search
        </button>
      </form>

      <Card>
        {contacts.length === 0 ? (
          search ? (
            <EmptyState title="No matches" description={`No customers match “${search}”.`} />
          ) : (
            <EmptyState
              title="No customers yet"
              description={canWrite ? "Add the people you do business with to keep their details in one place." : "Nobody has added customers yet."}
              action={canWrite ? <ButtonLink href={`/o/${orgId}/customers/new`}>Add customer</ButtonLink> : undefined}
            />
          )
        ) : (
          <ul className="divide-y divide-line">
            {contacts.map((c) => (
              <li key={c.id}>
                <Link href={`/o/${orgId}/customers/${c.id}`} className="block min-h-14 px-4 py-3 hover:bg-muted sm:px-5">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-sm text-ink-soft">
                    {[c.email, c.phone].filter(Boolean).join(" · ") || "No contact details"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {contacts.length === 200 ? <p className="mt-3 text-sm text-ink-soft">Showing the first 200. Use search to narrow down.</p> : null}
    </>
  );
}
