import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

export type CatalogItem = { id: string; name: string; unitPriceMinor: number; taxRateBp: number };

/** The organization's reusable price list, by name. */
export async function listCatalog(orgId: string): Promise<CatalogItem[]> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catalog_items")
    .select("id, name, unit_price_minor, tax_rate_bp")
    .eq("organization_id", orgId)
    .order("name")
    .limit(200);
  if (error) throw new Error("Could not load price list");
  return data.map((r) => ({ id: r.id, name: r.name, unitPriceMinor: r.unit_price_minor, taxRateBp: r.tax_rate_bp }));
}
