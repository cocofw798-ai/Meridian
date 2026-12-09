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
};

const QUOTE_WAIT_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Money waiting on a nudge: quotes sent 2+ days ago (or already opened)
 * without an answer, and invoices past their due date. Oldest first.
 */
export async function listFollowUps(orgId: string): Promise<FollowUp[]> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const [quotes, invoices] = await Promise.all([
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
  const q: FollowUp[] = quotes.data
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
  }));
  return [...i, ...q].slice(0, 8);
}
