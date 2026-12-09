import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import type { SearchKind, SearchResult } from "./types";

export type { SearchKind, SearchResult };

/** Customers, inquiries, quotes and invoices matching the text. */
export async function searchOrganization(
  orgId: string,
  query: string,
): Promise<{ available: boolean; results: SearchResult[] }> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_organization", { p_organization_id: orgId, p_query: query });
  // Not there yet when the database has not been updated.
  if (error?.code === "PGRST202") return { available: false, results: [] };
  if (error || !data) throw new Error("Search failed");
  return {
    available: true,
    results: data.map((r) => ({
      kind: r.kind as SearchKind,
      id: r.id,
      title: r.title,
      subtitle: r.subtitle || null,
      number: r.number,
      status: r.status,
      totalMinor: r.total_minor,
      currencyCode: r.currency_code,
    })),
  };
}
