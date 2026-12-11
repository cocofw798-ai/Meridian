import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FounderDashboard } from "@/components/founder/founder-views";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getFounderStats, isOperator, listFeedback } from "@/modules/founder/queries";
import { founderSetup } from "@/modules/founder/setup";

export const metadata: Metadata = { title: "Founder", robots: { index: false } };

async function Dashboard() {
  if (!(await isOperator())) notFound();
  const [stats, feedback] = await Promise.all([getFounderStats(), listFeedback()]);
  return <FounderDashboard stats={stats} feedback={feedback} setup={founderSetup()} />;
}

export default function FounderPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
