import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

export type ExpenseListItem = {
  id: string;
  spentOn: string;
  supplier: string;
  description: string | null;
  category: string;
  amountMinor: number;
  taxMinor: number;
  currencyCode: string;
  hasReceipt: boolean;
};

export type Expense = ExpenseListItem & { receipt: string | null; createdAt: string };

/** Missing table or column: the expenses migration hasn't run yet. */
const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204"]);

const COLUMNS = "id, spent_on, supplier, description, category, amount_minor, tax_minor, currency_code, has_receipt";

type Row = {
  id: string;
  spent_on: string;
  supplier: string;
  description: string | null;
  category: string;
  amount_minor: number;
  tax_minor: number;
  currency_code: string;
  has_receipt: boolean;
};

function toItem(r: Row): ExpenseListItem {
  return {
    id: r.id,
    spentOn: r.spent_on,
    supplier: r.supplier,
    description: r.description,
    category: r.category,
    amountMinor: Number(r.amount_minor),
    taxMinor: Number(r.tax_minor),
    currencyCode: r.currency_code,
    hasReceipt: r.has_receipt,
  };
}

/** The latest expenses, newest first. `ready` is false until the migration has run. */
export async function listExpenses(orgId: string, opts: { year?: number } = {}): Promise<{ ready: boolean; expenses: ExpenseListItem[] }> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  let query = supabase
    .from("expenses")
    .select(COLUMNS)
    .eq("organization_id", orgId)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(500);
  if (opts.year) query = query.gte("spent_on", `${opts.year}-01-01`).lte("spent_on", `${opts.year}-12-31`);
  const { data, error } = await query;
  if (error && NOT_READY.has(error.code)) return { ready: false, expenses: [] };
  if (error) throw new Error("Could not load expenses");
  return { ready: true, expenses: (data as Row[]).map(toItem) };
}

export async function getExpense(orgId: string, expenseId: string): Promise<Expense> {
  if (!z.uuid().safeParse(expenseId).success) notFound();
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const [{ data, error }, receipt] = await Promise.all([
    supabase.from("expenses").select(`${COLUMNS}, created_at`).eq("organization_id", orgId).eq("id", expenseId).maybeSingle(),
    supabase.from("expense_receipts").select("image").eq("organization_id", orgId).eq("expense_id", expenseId).maybeSingle(),
  ]);
  if (error && NOT_READY.has(error.code)) notFound();
  if (error) throw new Error("Could not load expense");
  if (!data) notFound();
  return { ...toItem(data as Row), createdAt: data.created_at, receipt: receipt.data?.image ?? null };
}

/** Tax rates the business uses on its own invoices, most used first: quick picks for VAT. */
export async function getCommonTaxRates(orgId: string): Promise<number[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("invoice_items")
    .select("tax_rate_bp")
    .eq("organization_id", orgId)
    .gt("tax_rate_bp", 0)
    .order("created_at", { ascending: false })
    .limit(300);
  const counts = new Map<number, number>();
  for (const r of data ?? []) counts.set(r.tax_rate_bp, (counts.get(r.tax_rate_bp) ?? 0) + 1);
  const rates = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([bp]) => bp).slice(0, 3);
  return rates.length ? rates : [2100, 900];
}

/** Suppliers paid before, most recent first: suggestions while typing. */
export async function listSuppliers(orgId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select("supplier")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error || !data) return [];
  return [...new Set(data.map((r) => r.supplier))].slice(0, 30);
}
