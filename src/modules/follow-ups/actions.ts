"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const input = z.object({
  organizationId: z.uuid(),
  kind: z.enum(["quote", "invoice"]),
  id: z.uuid(),
});

/**
 * Remembers that the customer was just reminded, so "Your day" leaves them
 * alone for a few days. The database stamps the time and checks the
 * document is still sent; row-level security checks the role.
 */
export async function markReminded(organizationId: string, kind: "quote" | "invoice", id: string): Promise<{ ok: boolean }> {
  await requireUser();
  const parsed = input.safeParse({ organizationId, kind, id });
  if (!parsed.success) return { ok: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from(parsed.data.kind === "quote" ? "quotes" : "invoices")
    .update({ reminded_at: new Date().toISOString() })
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.id)
    .select("id");
  return { ok: !error && (data?.length ?? 0) > 0 };
}
