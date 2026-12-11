import "server-only";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Is the signed-in person the founder? False until the database is updated. */
export const isOperator = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_operator");
  return !error && data === true;
});

const statsSchema = z.object({
  people: z.number(),
  people_7d: z.number(),
  people_30d: z.number(),
  businesses: z.number(),
  businesses_7d: z.number(),
  businesses_30d: z.number(),
  active_30d: z.number(),
  quotes_sent_30d: z.number(),
  quotes_accepted_30d: z.number(),
  invoices_sent_30d: z.number(),
  invoices_paid_30d: z.number(),
  leads_30d: z.number(),
  posts_30d: z.number(),
  feedback_open: z.number(),
  reports_open: z.number(),
  weeks: z.array(z.object({ week: z.string(), people: z.number(), businesses: z.number() })),
});

export type FounderStats = z.infer<typeof statsSchema>;

export async function getFounderStats(): Promise<FounderStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("founder_stats");
  if (error) throw new Error("Could not load the dashboard");
  return statsSchema.parse(data);
}

export type FeedbackItem = {
  id: string;
  message: string;
  page: string | null;
  createdAt: string;
  done: boolean;
  senderName: string | null;
  senderEmail: string;
  businessName: string | null;
};

export async function listFeedback(): Promise<FeedbackItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("founder_feedback", { p_limit: 200 });
  if (error) throw new Error("Could not load feedback");
  return (data ?? []).map((f) => ({
    id: f.id,
    message: f.message,
    page: f.page,
    createdAt: f.created_at,
    done: f.done,
    senderName: f.sender_name,
    senderEmail: f.sender_email,
    businessName: f.business_name,
  }));
}

export type ReportItem = {
  postId: string;
  body: string;
  postedAt: string;
  authorId: string;
  authorName: string | null;
  authorSuspended: boolean;
  reports: number;
  reasons: string[];
  details: string[];
  lastReportAt: string;
  hidden: boolean;
  decision: string | null;
};

export async function listReports(): Promise<ReportItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("founder_reports");
  if (error) throw new Error("Could not load reports");
  return (data ?? []).map((r) => ({
    postId: r.post_id,
    body: r.body,
    postedAt: r.posted_at,
    authorId: r.author_id,
    authorName: r.author_name,
    authorSuspended: r.author_suspended,
    reports: r.reports,
    reasons: r.reasons ?? [],
    details: r.details ?? [],
    lastReportAt: r.last_report_at,
    hidden: r.hidden,
    decision: r.decision,
  }));
}
