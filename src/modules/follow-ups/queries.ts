import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { todayIn } from "@/modules/invoices/status";

export type FollowUp = {
  kind: "quote" | "invoice";
  id: string;
  number: number | null;
  title: string;
  customerName: string;
  totalMinor: number;
  currencyCode: string;
  /** When it was sent (quotes) or became due (invoices). */
  since: string;
  viewCount: number;
  lastViewedAt: string | null;
  /** The customer's latest message on the quote, when it still needs a reply. */
  question: string | null;
};

const QUOTE_WAIT_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Quotes whose latest message is from the customer, newest question first.
 * Tolerates the messages table not existing yet (migration not applied).
 */
async function unansweredQuestions(orgId: string): Promise<FollowUp[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quote_messages")
    .select("quote_id, author, body, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error || !data) return [];

  const latest = new Map<string, { body: string; createdAt: string }>();
  const seen = new Set<string>();
  for (const m of data) {
    if (seen.has(m.quote_id)) continue;
    seen.add(m.quote_id);
    if (m.author === "customer") latest.set(m.quote_id, { body: m.body, createdAt: m.created_at });
  }
  if (latest.size === 0) return [];

  const { data: quotes, error: qError } = await supabase
    .from("quotes")
    .select("id, number, title, customer_name, total_minor, currency_code, view_count, last_viewed_at")
    .eq("organization_id", orgId)
    .in("status", ["sent", "accepted"])
    .in("id", [...latest.keys()].slice(0, 20));
  if (qError || !quotes) return [];

  return quotes
    .map((r) => {
      const m = latest.get(r.id)!;
      return {
        kind: "quote" as const,
        id: r.id,
        number: r.number,
        title: r.title,
        customerName: r.customer_name,
        totalMinor: r.total_minor,
        currencyCode: r.currency_code,
        since: m.createdAt,
        viewCount: r.view_count,
        lastViewedAt: r.last_viewed_at,
        question: m.body,
      };
    })
    .sort((a, b) => b.since.localeCompare(a.since));
}

/**
 * What needs the owner today: customer questions waiting on a reply first,
 * then invoices past their due date, then quotes sent 2+ days ago (or
 * already opened) without an answer. Oldest first within each group.
 */
export async function listFollowUps(orgId: string): Promise<FollowUp[]> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const [questions, quotes, invoices] = await Promise.all([
    unansweredQuestions(orgId),
    supabase
      .from("quotes")
      .select("id, number, title, customer_name, total_minor, currency_code, sent_at, view_count, last_viewed_at")
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .order("sent_at", { ascending: true })
      .limit(20),
    supabase
      .from("invoices")
      .select("id, number, title, customer_name, total_minor, currency_code, due_date, view_count, last_viewed_at")
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .lt("due_date", todayIn(organization.timezone))
      .order("due_date", { ascending: true })
      .limit(20),
  ]);
  if (quotes.error || invoices.error) throw new Error("Could not load follow-ups");

  const now = Date.now();
  const asked = new Set(questions.map((f) => f.id));
  const q: FollowUp[] = quotes.data
    .filter((r) => !asked.has(r.id))
    .filter((r) => r.sent_at && (r.view_count > 0 || now - new Date(r.sent_at).getTime() >= QUOTE_WAIT_MS))
    .map((r) => ({
      kind: "quote",
      id: r.id,
      number: r.number,
      title: r.title,
      customerName: r.customer_name,
      totalMinor: r.total_minor,
      currencyCode: r.currency_code,
      since: r.sent_at as string,
      viewCount: r.view_count,
      lastViewedAt: r.last_viewed_at,
      question: null,
    }));
  const i: FollowUp[] = invoices.data.map((r) => ({
    kind: "invoice",
    id: r.id,
    number: r.number,
    title: r.title,
    customerName: r.customer_name,
    totalMinor: r.total_minor,
    currencyCode: r.currency_code,
    since: `${r.due_date}T12:00:00Z`,
    viewCount: r.view_count,
    lastViewedAt: r.last_viewed_at,
    question: null,
  }));
  return [...questions, ...i, ...q].slice(0, 8);
}
