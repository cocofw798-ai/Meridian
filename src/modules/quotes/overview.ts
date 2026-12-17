import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

/** A sent quote worth chasing, for the home screen's "Biggest open quotes". */
export type HotQuote = {
  id: string;
  number: number;
  title: string;
  customerName: string;
  totalMinor: number;
  currencyCode: string;
  /** "2026-12-21" or null. */
  validUntil: string | null;
  sentAt: string;
  viewCount: number;
};

export type OverviewExtras = {
  hotQuotes: HotQuote[];
  /** Quotes answered in the last 12 months. */
  winRate: { won: number; decided: number };
};

/** The biggest quotes still out, and how many answered quotes were accepted this past year. */
export async function getOverviewExtras(orgId: string): Promise<OverviewExtras> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate())).toISOString();

  const [hot, won, declined] = await Promise.all([
    supabase
      .from("quotes")
      .select("id, number, title, customer_name, total_minor, currency_code, valid_until, status_changed_at, view_count")
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .order("total_minor", { ascending: false })
      .limit(4),
    supabase.from("quotes").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", "accepted").gte("responded_at", since),
    supabase.from("quotes").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", "declined").gte("responded_at", since),
  ]);
  if (hot.error || won.error || declined.error) throw new Error("Could not load the overview");

  return {
    hotQuotes: hot.data.map((q) => ({
      id: q.id,
      number: q.number,
      title: q.title,
      customerName: q.customer_name,
      totalMinor: q.total_minor,
      currencyCode: q.currency_code,
      validUntil: q.valid_until,
      sentAt: q.status_changed_at,
      viewCount: q.view_count ?? 0,
    })),
    winRate: { won: won.count ?? 0, decided: (won.count ?? 0) + (declined.count ?? 0) },
  };
}
