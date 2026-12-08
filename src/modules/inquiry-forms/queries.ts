import "server-only";
import { createClient } from "@/lib/supabase/server";

export type InquiryFormSettings = { publicKey: string; enabled: boolean } | null;

/** The organization's public form settings (visible to members). */
export async function getInquiryForm(orgId: string): Promise<InquiryFormSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inquiry_forms")
    .select("public_key, enabled")
    .eq("organization_id", orgId)
    .maybeSingle();
  if (error) throw new Error("Could not load inquiry form");
  return data ? { publicKey: data.public_key, enabled: data.enabled } : null;
}

/** Public lookup by key; returns the organization name only if the form is enabled. */
export async function getPublicForm(publicKey: string): Promise<{ organizationName: string } | null> {
  if (!/^[0-9a-f]{32}$/.test(publicKey)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_inquiry_form", { p_public_key: publicKey });
  if (error || !data?.[0]) return null;
  return { organizationName: data[0].organization_name };
}
