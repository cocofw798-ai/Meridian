import "server-only";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * For download routes: the organization when the signed-in user is a
 * member, or the Response to send instead. Row-level security still
 * applies to every query that follows.
 */
export async function exportAccess(orgId: string): Promise<{ name: string; timezone: string; slug: string } | Response> {
  if (!z.uuid().safeParse(orgId).success) return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });

  const supabase = await createClient();
  const { data } = await supabase
    .from("organization_memberships")
    .select("organizations!inner(name, timezone)")
    .eq("organization_id", orgId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });

  const { name, timezone } = data.organizations;
  const slug = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "meridian";
  return { name, timezone, slug };
}

export function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
