import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { SearchResults } from "@/components/search/search-results";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { searchOrganization } from "@/modules/search/queries";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({
  params,
  searchParams,
}: PageProps<"/o/[orgId]/search">) {
  const { orgId } = await params;
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim().slice(0, 100);
  await getOrganizationContext(orgId);
  const search =
    query.length >= 2 ? await searchOrganization(orgId, query) : null;

  return (
    <>
      <h1 className="sr-only"><T>Search</T></h1>
      <form action={`/o/${orgId}/search`} role="search" className="relative">
        <Icon
          name="search"
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-ink-faint"
        />
        <input
          type="search"
          name="q"
          defaultValue={query}
          autoFocus
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
          placeholder="Name, phone, email, Q-0041…"
          aria-label="Search customers, inquiries, quotes and invoices"
          className="block min-h-14 w-full rounded-2xl border border-line bg-surface pr-4 pl-12 text-base text-ink placeholder:text-ink-faint transition-[border-color,box-shadow] focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none"
        />
      </form>

      {search === null ? (
        <p className="mt-6 text-center text-sm text-ink-soft">
          {query.length === 1
            ? "Type at least two letters."
            : "Find any customer, inquiry, quote or invoice."}
        </p>
      ) : !search.available ? (
        <p className="mt-6 text-center text-sm text-ink-soft">
          <T>Search is being switched on. Please try again in a little while.</T>
        </p>
      ) : search.results.length === 0 ? (
        <div className="mt-10 text-center">
          <p className="font-medium">Nothing found for “{query}”</p>
          <p className="mt-1 text-sm text-ink-soft">
            <T>Try part of a name, a phone number or a quote number like Q-0041.</T>
          </p>
        </div>
      ) : (
        <SearchResults orgId={orgId} results={search.results} />
      )}
    </>
  );
}
