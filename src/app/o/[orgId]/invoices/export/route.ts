import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { invoicesCsv } from "@/modules/invoices/export";

/** Download issued invoices as CSV, for the accountant. ?year=2026 or all. */
export async function GET(request: Request, ctx: RouteContext<"/o/[orgId]/invoices/export">) {
  const { orgId } = await ctx.params;
  if (!z.uuid().safeParse(orgId).success) return new Response("Not found", { status: 404 });

  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });

  const supabase = await createClient();
  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("organizations!inner(name, timezone)")
    .eq("organization_id", orgId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) return new Response("Not found", { status: 404 });

  const yearParam = new URL(request.url).searchParams.get("year");
  const year = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null;

  const org = membership.organizations;
  const csv = await invoicesCsv(orgId, org.timezone, year);
  const slug = org.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "meridian";
  const filename = `${slug}-invoices-${year ?? "all"}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
