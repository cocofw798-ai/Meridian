"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Records that a customer opened a sent quote or invoice. The database
 * ignores drafts, unknown links and members of the business itself.
 */
export async function recordView(kind: "quote" | "invoice", key: string): Promise<void> {
  if ((kind !== "quote" && kind !== "invoice") || !/^[0-9a-f]{32}$/.test(key)) return;
  const supabase = await createClient();
  await supabase.rpc("record_document_view", { p_kind: kind, p_public_key: key });
}
