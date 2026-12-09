import { invoicesCsv } from "@/modules/invoices/export";
import { csvResponse, exportAccess } from "@/modules/organizations/export-access";

/** Download issued invoices as CSV, for the accountant. ?year=2026 or all. */
export async function GET(request: Request, ctx: RouteContext<"/o/[orgId]/invoices/export">) {
  const { orgId } = await ctx.params;
  const org = await exportAccess(orgId);
  if (org instanceof Response) return org;

  const yearParam = new URL(request.url).searchParams.get("year");
  const year = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null;
  const csv = await invoicesCsv(orgId, org.timezone, year);
  return csvResponse(csv, `${org.slug}-invoices-${year ?? "all"}.csv`);
}
