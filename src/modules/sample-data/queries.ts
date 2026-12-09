import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function hasSampleData(orgId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_sample_data", { p_organization_id: orgId });
  if (error) return false;
  return data === true;
}
