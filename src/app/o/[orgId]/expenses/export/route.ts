import { csvCell } from "@/lib/csv";
import { minorToInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { categoryMeta } from "@/modules/expenses/categories";
import { csvResponse, exportAccess } from "@/modules/organizations/export-access";

const PAGE = 1000;

/** Every expense of a year (or all of them), oldest first, for the accountant. */
export async function GET(request: Request, ctx: RouteContext<"/o/[orgId]/expenses/export">) {
  const { orgId } = await ctx.params;
  const org = await exportAccess(orgId);
  if (org instanceof Response) return org;
  const yearParam = new URL(request.url).searchParams.get("year");
  const year = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null;

  const supabase = await createClient();
  type Row = {
    spent_on: string;
    supplier: string;
    category: string;
    description: string | null;
    amount_minor: number;
    tax_minor: number;
    currency_code: string;
    has_receipt: boolean;
  };
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from("expenses")
      .select("spent_on, supplier, category, description, amount_minor, tax_minor, currency_code, has_receipt")
      .eq("organization_id", orgId);
    if (year !== null) query = query.gte("spent_on", `${year}-01-01`).lte("spent_on", `${year}-12-31`);
    const { data, error } = await query
      .order("spent_on", { ascending: true })
      .order("created_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return new Response("Could not load expenses", { status: 500 });
    rows.push(...data);
    if (data.length < PAGE) break;
  }

  const lines = [
    ["Date", "Paid to", "Category", "Note", "Total", "VAT", "Without VAT", "Currency", "Receipt photo"].map(csvCell).join(","),
    ...rows.map((r) =>
      [
        r.spent_on,
        r.supplier,
        categoryMeta(r.category).label,
        r.description,
        minorToInput(r.amount_minor, r.currency_code),
        minorToInput(r.tax_minor, r.currency_code),
        minorToInput(r.amount_minor - r.tax_minor, r.currency_code),
        r.currency_code,
        r.has_receipt ? "Yes" : "No",
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  return csvResponse("﻿" + lines.join("\r\n") + "\r\n", `${org.slug}-expenses${year ? `-${year}` : ""}.csv`);
}
