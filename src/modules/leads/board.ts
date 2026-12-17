import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { LeadStatus } from "@/lib/types";
import { getOrganizationContext } from "@/modules/organizations/queries";

export type BoardLead = {
  id: string;
  name: string;
  company: string | null;
  message: string | null;
  source: "manual" | "form" | "booking";
  status: LeadStatus;
  createdAt: string;
  /** Value of the lead's quote (accepted, else sent, else draft), if it has one. */
  valueMinor: number | null;
};

export type LeadBoardData = {
  leads: BoardLead[];
  currency: string;
  won: { count: number; valueMinor: number };
  lostCount: number;
};

const QUOTE_RANK: Record<string, number> = { accepted: 3, sent: 2, draft: 1, declined: 0 };

/** Open leads for the board, with quote values, plus this month's wins and all losses. */
export async function getLeadBoard(orgId: string): Promise<LeadBoardData> {
  const { organization } = await getOrganizationContext(orgId);
  const tz = organization.timezone;
  const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { year: "numeric", month: "2-digit", timeZone: tz });
  const thisMonth = monthKey(new Date());
  const since = new Date(Date.now() - 32 * 86_400_000).toISOString();

  const supabase = await createClient();
  const [open, won, lost] = await Promise.all([
    supabase
      .from("leads")
      .select("id, name, company, message, source, status, created_at")
      .eq("organization_id", orgId)
      .in("status", ["new", "contacted", "quoted"])
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("leads")
      .select("id, name, company, message, source, status, created_at, status_changed_at")
      .eq("organization_id", orgId)
      .eq("status", "won")
      .gte("status_changed_at", since)
      .limit(300),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", "lost"),
  ]);
  if (open.error || won.error) throw new Error("Could not load the pipeline");

  const wonRows = won.data.filter((r) => monthKey(new Date(r.status_changed_at)) === thisMonth);
  const ids = [...open.data, ...wonRows].map((r) => r.id);

  // One value per lead: its best quote.
  const values = new Map<string, { rank: number; total: number }>();
  if (ids.length) {
    const { data } = await supabase
      .from("quotes")
      .select("lead_id, status, total_minor")
      .eq("organization_id", orgId)
      .in("lead_id", ids)
      .limit(1000);
    for (const q of data ?? []) {
      if (!q.lead_id) continue;
      const rank = QUOTE_RANK[q.status] ?? 0;
      if (rank === 0) continue;
      const cur = values.get(q.lead_id);
      if (!cur || rank > cur.rank || (rank === cur.rank && q.total_minor > cur.total)) values.set(q.lead_id, { rank, total: q.total_minor });
    }
  }

  return {
    leads: open.data.map((r) => ({
      id: r.id,
      name: r.name,
      company: r.company,
      message: r.message,
      source: r.source,
      status: r.status,
      createdAt: r.created_at,
      valueMinor: values.get(r.id)?.total ?? null,
    })),
    currency: organization.currencyCode,
    won: { count: wonRows.length, valueMinor: wonRows.reduce((s, r) => s + (values.get(r.id)?.total ?? 0), 0) },
    lostCount: lost.count ?? 0,
  };
}
