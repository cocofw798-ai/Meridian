import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoBar, DemoGuard } from "@/components/demo/demo-guard";
import { DemoShell } from "@/components/demo/demo-shell";
import { ExpensesOverview } from "@/components/expenses/expenses-overview";
import { demoExpenses } from "@/lib/demo/docs-data";
import { DEMO_ORG } from "@/lib/demo/hub-data";
import { todayIn } from "@/modules/invoices/status";

export const metadata: Metadata = {
  title: "Demo expenses",
  description: "See Meridian's expenses with example costs: money in against money out, where it went, and receipts still missing. No account needed.",
};

async function View() {
  await connection();
  const today = todayIn("Europe/Amsterdam");
  return (
    <ExpensesOverview
      orgId={DEMO_ORG}
      currency="EUR"
      today={today}
      year={Number(today.slice(0, 4))}
      ready
      expenses={demoExpenses(today)}
      canWrite
      added={false}
      moneyIn={310_500}
      basePath="/demo/expenses"
    />
  );
}

/** Expenses with example data. Nothing is saved. */
export default function DemoExpensesPage() {
  return (
    <DemoGuard>
      <DemoBar current="app" />
      <DemoShell orgId={DEMO_ORG} top={11}>
        <Suspense>
          <View />
        </Suspense>
      </DemoShell>
    </DemoGuard>
  );
}
