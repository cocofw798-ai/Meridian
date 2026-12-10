import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BillingView } from "@/components/billing/billing-view";
import { InsightsView } from "@/components/insights/insights-view";
import { InviteView } from "@/components/referrals/invite-view";
import type { PlanInfo } from "@/modules/billing/queries";
import type { Insights } from "@/modules/insights/queries";

const ORG = "00000000-0000-4000-8000-000000000000";

const FREE: PlanInfo = {
  ready: true,
  plan: "free",
  status: null,
  subscribedPlan: null,
  periodEnd: null,
  cancelAtPeriodEnd: false,
  hasCustomer: false,
  launched: true,
  earlyAccess: false,
  earlyAccessUntil: null,
  memberLimit: 1,
  documentLimit: 10,
  seatsUsed: 1,
  quotesThisMonth: 8,
  invoicesThisMonth: 10,
};

const EARLY: PlanInfo = {
  ...FREE,
  plan: "team",
  launched: false,
  earlyAccess: true,
  memberLimit: 15,
  documentLimit: null,
  quotesThisMonth: 14,
  invoicesThisMonth: 11,
};

const PRO: PlanInfo = {
  ...FREE,
  plan: "pro",
  status: "active",
  subscribedPlan: "pro",
  periodEnd: new Date(Date.now() + 20 * 86400000).toISOString(),
  hasCustomer: true,
  memberLimit: 3,
  documentLimit: null,
  seatsUsed: 2,
  quotesThisMonth: 23,
  invoicesThisMonth: 17,
};

function sampleInsights(team: boolean): Insights {
  const now = new Date();
  const paid = [210000, 185000, 240000, 0, 198000, 265000, 310000, 288000, 225000, 342000, 296000, 158000];
  return {
    months: paid.map((p, i) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
      return { month: d.toISOString().slice(0, 7), paidMinor: p, invoicedMinor: Math.round(p * 1.1) };
    }),
    outstandingMinor: 412000,
    overdueMinor: 95000,
    quotesSent: 64,
    quotesWon: 29,
    quotesLost: 18,
    avgDaysToPaid: 11.4,
    topCustomers: [
      { name: "Café De Hoek", paidMinor: 486000, invoices: 12 },
      { name: "Mark Peters", paidMinor: 310000, invoices: 3 },
      { name: "Studio Linde", paidMinor: 204500, invoices: 4 },
      { name: "Van Dam Bakery", paidMinor: 98000, invoices: 2 },
    ],
    people: team
      ? [
          { userId: "a", name: "Alice", quotesSent: 38, quotesWon: 19, wonMinor: 1840000, paidMinor: 1620000 },
          { userId: "b", name: "Bram", quotesSent: 26, quotesWon: 10, wonMinor: 920000, paidMinor: 810000 },
        ]
      : null,
  };
}

async function Preview({ searchParams }: { searchParams: PageProps<"/dev/plans">["searchParams"] }) {
  await connection();
  const { view = "billing-free" } = await searchParams;
  switch (view) {
    case "billing-pro":
      return <BillingView orgId={ORG} timeZone="Europe/Lisbon" info={PRO} isOwner payments />;
    case "billing-early":
      return <BillingView orgId={ORG} timeZone="Europe/Lisbon" info={EARLY} isOwner payments={false} />;
    case "invite":
      return (
        <InviteView
          orgName="Koster Tiling"
          timeZone="Europe/Lisbon"
          earning
          referrals={{
            url: "https://meridian.example/r/k7mq2xpa",
            total: 3,
            months: 2,
            joined: [
              { name: "Studio Linde", joinedAt: "2026-12-08T10:00:00Z", counts: false },
              { name: "Van Dam Bakery", joinedAt: "2026-12-01T10:00:00Z", counts: true },
              { name: "Café De Hoek", joinedAt: "2026-11-20T10:00:00Z", counts: true },
            ],
          }}
        />
      );
    case "invite-empty":
      return (
        <InviteView
          orgName="Koster Tiling"
          timeZone="Europe/Lisbon"
          earning
          referrals={{ url: "https://meridian.example/r/k7mq2xpa", total: 0, months: 0, joined: [] }}
        />
      );
    case "billing-off":
      return <BillingView orgId={ORG} timeZone="Europe/Lisbon" info={FREE} isOwner payments={false} />;
    case "insights":
      return <InsightsView orgId={ORG} currency="EUR" insights={sampleInsights(false)} plan="pro" />;
    case "insights-team":
      return <InsightsView orgId={ORG} currency="EUR" insights={sampleInsights(true)} plan="team" />;
    case "insights-free":
      return <InsightsView orgId={ORG} currency="EUR" insights={null} plan="free" />;
    default:
      return <BillingView orgId={ORG} timeZone="Europe/Lisbon" info={FREE} isOwner payments />;
  }
}

/** Local design preview of the Plan and Insights pages with sample data. Never available in production. */
export default function PlansPreview({ searchParams }: PageProps<"/dev/plans">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="px-4 pt-6 pb-16 md:px-10 md:pt-10">
      <div className="mx-auto max-w-4xl">
        <Suspense>
          <Preview searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
