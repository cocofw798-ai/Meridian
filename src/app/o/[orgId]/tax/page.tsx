import type { Metadata } from "next";
import { TaxYearView } from "@/components/tax/tax-year-view";
import { todayIn } from "@/modules/invoices/status";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { getTaxYear } from "@/modules/tax/queries";

export const metadata: Metadata = { title: "Tax summary" };

export default async function TaxPage({ params, searchParams }: PageProps<"/o/[orgId]/tax">) {
  const { orgId } = await params;
  const { year: yearParam } = await searchParams;
  const { organization } = await getOrganizationContext(orgId);
  const today = todayIn(organization.timezone);
  const thisYear = Number(today.slice(0, 4));
  const asked = Number(yearParam);
  const year = Number.isInteger(asked) && asked >= thisYear - 10 && asked <= thisYear ? asked : thisYear;
  const data = await getTaxYear(orgId, year);
  return <TaxYearView orgId={orgId} data={data} today={today} />;
}
