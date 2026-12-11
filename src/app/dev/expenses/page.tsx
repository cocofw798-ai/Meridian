import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoShell } from "@/components/demo/demo-shell";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { ExpensesOverview } from "@/components/expenses/expenses-overview";
import { Card, CardBody } from "@/components/ui/card";
import { DEMO_ORG as ORG } from "@/lib/demo/hub-data";
import { createExpense } from "@/modules/expenses/actions";
import type { ExpenseListItem } from "@/modules/expenses/queries";

const e = (n: number, spentOn: string, supplier: string, category: string, amountMinor: number, taxMinor: number, hasReceipt: boolean, description: string | null = null): ExpenseListItem => ({
  id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
  spentOn,
  supplier,
  description,
  category,
  amountMinor,
  taxMinor,
  currencyCode: "EUR",
  hasReceipt,
});

const EXPENSES = [
  e(1, "2026-12-09", "Gamma Bouwmarkt", "materials", 18745, 3253, true, "Tiles for the Jansen bathroom"),
  e(2, "2026-12-06", "Shell", "vehicle", 8420, 1461, true),
  e(3, "2026-12-02", "KPN", "phone", 3500, 607, false),
  e(4, "2026-11-28", "Hornbach", "tools", 24900, 4321, true, "New tile cutter"),
  e(5, "2026-11-14", "Gamma Bouwmarkt", "materials", 6210, 1078, true),
  e(6, "2026-11-03", "Adobe", "software", 2419, 420, false),
];

/** Local design preview of the expenses screens. Never available in production. */
export default function ExpensesPreview({ searchParams }: PageProps<"/dev/expenses">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <DemoShell orgId={ORG}>
      <Suspense>
        <Preview searchParams={searchParams} />
      </Suspense>
    </DemoShell>
  );
}

async function Preview({ searchParams }: { searchParams: PageProps<"/dev/expenses">["searchParams"] }) {
  await connection();
  const { view } = await searchParams;
  return (
    <>
      {view === "new" ? (
        <Card className="max-w-xl">
          <CardBody>
            <ExpenseForm
              action={createExpense}
              orgId={ORG}
              currency="EUR"
              taxRates={[2100, 900]}
              suppliers={["Gamma Bouwmarkt", "Shell"]}
              today="2026-12-11"
              receipt={null}
              defaults={{ spentOn: "2026-12-11", supplier: "", description: "", category: "materials", amount: "", tax: "" }}
              submitLabel="Save expense"
              cancelHref="#"
            />
          </CardBody>
        </Card>
      ) : (
        <ExpensesOverview
          orgId={ORG}
          currency="EUR"
          today="2026-12-11"
          year={2026}
          ready={view !== "notready"}
          expenses={view === "empty" ? [] : EXPENSES}
          canWrite
          added={view === "added"}
        />
      )}
    </>
  );
}
