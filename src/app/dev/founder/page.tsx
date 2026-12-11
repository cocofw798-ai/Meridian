import { connection } from "next/server";
import { Suspense } from "react";
import { FounderDashboard, ReportsView } from "@/components/founder/founder-views";
import type { FounderStats } from "@/modules/founder/queries";

/** Preview of the founder pages with made-up numbers (local development only). */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/founder">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const weeks = [3, 5, 4, 8, 6, 9, 12, 10, 14, 11, 17, 9].map((people, i) => ({
    week: new Date(Date.UTC(2026, 8, 21 + i * 7)).toISOString().slice(0, 10),
    people,
    businesses: Math.round(people * 0.6),
  }));
  const stats: FounderStats = {
    people: 128, people_7d: 9, people_30d: 51, businesses: 74, businesses_7d: 6, businesses_30d: 29, active_30d: 41,
    quotes_sent_30d: 212, quotes_accepted_30d: 97, invoices_sent_30d: 160, invoices_paid_30d: 121, leads_30d: 330, posts_30d: 44,
    feedback_open: 2, reports_open: 1, weeks,
  };
  if (sp.page === "reports") {
    return (
      <ReportsView
        reports={[{
          postId: "00000000-0000-4000-8000-000000000001", body: "Cheap watches!! Click my link for 90% off", postedAt: "2026-12-08T10:00:00Z",
          authorId: "00000000-0000-4000-8000-000000000002", authorName: "Watch Deals", authorSuspended: false, reports: 3,
          reasons: ["spam"], details: ["Selling watches", "Same post in every group"], lastReportAt: "2026-12-10T10:00:00Z", hidden: true, decision: null,
        }]}
      />
    );
  }
  return (
    <FounderDashboard
      stats={stats}
      setup={[
        { name: "Server key", on: true, unlocks: "Phone notifications, automatic reminders and recording payments", needs: "SUPABASE_SECRET_KEY" },
        { name: "Email sending", on: false, unlocks: "Email quotes and invoices from the app, and email reminders", needs: "RESEND_API_KEY and EMAIL_FROM" },
        { name: "Text messages", on: false, unlocks: "Text quotes, invoices and reminders to customers", needs: "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM" },
      ]}
      feedback={[
        { id: "1", message: "Could the quote page show my logo bigger?", page: "/o/x/quotes/y", createdAt: "2026-12-10T09:00:00Z", done: false, senderName: "Sam", senderEmail: "sam@example.com", businessName: "Koster Tiling" },
        { id: "2", message: "Love the time tracker.", page: "/o/x/jobs", createdAt: "2026-12-09T09:00:00Z", done: true, senderName: "Ana", senderEmail: "ana@example.com", businessName: null },
      ]}
    />
  );
}

export default function FounderPreview({ searchParams }: PageProps<"/dev/founder">) {
  return (
    <main data-app className="mx-auto max-w-4xl px-4 pt-6 pb-16">
      <Suspense>
        <Preview searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
