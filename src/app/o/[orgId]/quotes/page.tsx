import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { QuotesListView } from "@/components/quotes/quotes-list-view";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { countQuotesByStatus, getQuoteSummary, listQuotes, parseQuoteFilter } from "@/modules/quotes/queries";

export default async function QuotesPage({ params, searchParams }: PageProps<"/o/[orgId]/quotes">) {
  const { orgId } = await params;
  const { status } = await searchParams;
  const filter = parseQuoteFilter(status);
  const { role, organization } = await getOrganizationContext(orgId);
  const [quotes, counts, summary] = await Promise.all([
    listQuotes(orgId, { status: filter }),
    countQuotesByStatus(orgId),
    getQuoteSummary(orgId),
  ]);
  const canWrite = can.writeQuotes(role);

  return (
    <>
      <PageHeader
        title="Quotes"
        description="Price the job, send a link, get a yes."
        action={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/o/${orgId}/quotes/templates`} variant="secondary">
                <Icon name="repeat" className="h-4 w-4" /> <T>Templates</T>
              </ButtonLink>
              <ButtonLink href={`/o/${orgId}/quotes/new`}>
                <Icon name="plus" className="h-4 w-4" /> <T>New quote</T>
              </ButtonLink>
            </div>
          ) : undefined
        }
      />

      <QuotesListView
        d={{
          orgId,
          basePath: `/o/${orgId}/quotes`,
          filter,
          counts,
          summary,
          quotes,
          timeZone: organization.timezone,
          canWrite,
          exportHref: `/o/${orgId}/quotes/export`,
        }}
      />
    </>
  );
}
