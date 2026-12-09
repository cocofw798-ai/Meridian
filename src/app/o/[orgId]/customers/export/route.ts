import { csvCell } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";
import { csvResponse, exportAccess } from "@/modules/organizations/export-access";

const PAGE = 1000;

/** Download the customer list as CSV, to move it into another tool or a mailing list. */
export async function GET(_request: Request, ctx: RouteContext<"/o/[orgId]/customers/export">) {
  const { orgId } = await ctx.params;
  const org = await exportAccess(orgId);
  if (org instanceof Response) return org;

  const supabase = await createClient();
  const rows: { name: string; email: string | null; phone: string | null; created_at: string }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("contacts")
      .select("name, email, phone, created_at")
      .eq("organization_id", orgId)
      .order("name", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return new Response("Could not load customers", { status: 500 });
    rows.push(...data);
    if (data.length < PAGE) break;
  }

  const lines = [
    ["Name", "Email", "Phone", "Added"].map(csvCell).join(","),
    ...rows.map((r) =>
      [r.name, r.email, r.phone, new Date(r.created_at).toLocaleDateString("en-CA", { timeZone: org.timezone })].map(csvCell).join(","),
    ),
  ];
  return csvResponse("﻿" + lines.join("\r\n") + "\r\n", `${org.slug}-customers.csv`);
}
