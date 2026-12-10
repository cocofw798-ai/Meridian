import { csvResponse, exportAccess } from "@/modules/organizations/export-access";
import { quotesCsv } from "@/modules/quotes/export";

/** Download all quotes as CSV. */
export async function GET(_request: Request, ctx: RouteContext<"/o/[orgId]/quotes/export">) {
  const { orgId } = await ctx.params;
  const org = await exportAccess(orgId);
  if (org instanceof Response) return org;
  return csvResponse(await quotesCsv(orgId, org.timezone), `${org.slug}-quotes.csv`);
}
