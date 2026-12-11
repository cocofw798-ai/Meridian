import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportsView } from "@/components/founder/founder-views";
import { PageSkeleton } from "@/components/ui/skeleton";
import { isOperator, listReports } from "@/modules/founder/queries";

export const metadata: Metadata = { title: "Reports", robots: { index: false } };

async function Reports() {
  if (!(await isOperator())) notFound();
  return <ReportsView reports={await listReports()} />;
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reports />
    </Suspense>
  );
}
