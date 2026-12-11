import { notFound } from "next/navigation";
import { DemoShell } from "@/components/demo/demo-shell";
import { TaxYearView } from "@/components/tax/tax-year-view";
import { DEMO_ORG as ORG } from "@/lib/demo/hub-data";
import type { QuarterSummary } from "@/modules/tax/queries";

const q = (quarter: 1 | 2 | 3 | 4, sales: number, expenses: number, credit = 0): QuarterSummary => ({
  quarter,
  from: "",
  to: "",
  invoiceCount: sales ? 6 + quarter : 0,
  creditNoteCount: credit ? 1 : 0,
  salesNetMinor: sales - credit,
  salesTaxMinor: Math.round((sales - credit) * 0.21),
  byRate: sales ? [{ rateBp: 2100, netMinor: sales - credit, taxMinor: Math.round((sales - credit) * 0.21) }] : [],
  expenseCount: expenses ? 9 : 0,
  expensesNetMinor: expenses,
  expensesTaxMinor: Math.round(expenses * 0.21),
});

/** Local design preview of the tax summary. Never available in production. */
export default function TaxPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <DemoShell orgId={ORG}>
      <TaxYearView
        orgId={ORG}
        today="2026-12-11"
        data={{
          year: 2026,
          currencyCode: "EUR",
          expensesReady: true,
          otherCurrencyCount: 0,
          quarters: [q(1, 1840000, 420000), q(2, 2310000, 515000), q(3, 1975000, 380000, 45000), q(4, 1260000, 1650000)],
        }}
      />
    </DemoShell>
  );
}
