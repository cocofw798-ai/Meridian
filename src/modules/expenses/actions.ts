"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { parseMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_VALUES, RECEIPT_MAX_LENGTH } from "./categories";

const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204"]);
const NOT_READY_MESSAGE = "Expenses are being switched on. Try again in a few minutes.";
const RECEIPT = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const FIELDS = ["spentOn", "supplier", "description", "category", "amount", "tax", "receipt"];

const expenseInput = z.object({
  spentOn: z.iso.date("Choose the date you paid"),
  supplier: z.string().trim().min(1, "Who did you pay?").max(200, "Keep it under 200 characters"),
  description: z.string().trim().max(500, "Keep it under 500 characters").transform((v) => v || null),
  category: z.enum(CATEGORY_VALUES).catch("other"),
  amount: z.string().trim().min(1, "Enter what you paid"),
  tax: z.string().trim(),
  receipt: z
    .string()
    .max(RECEIPT_MAX_LENGTH, "That photo is too large")
    .refine((v) => v === "" || v === "keep" || RECEIPT.test(v), "That photo could not be used")
    .catch(""),
});

async function orgCurrency(orgId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("currency_code").eq("id", orgId).maybeSingle();
  return data?.currency_code ?? null;
}

/** Validates the form; amounts come back in minor units of the business's currency. */
async function parse(orgId: string, values: Record<string, string>) {
  const parsed = expenseInput.safeParse({ description: "", tax: "", receipt: "", category: "other", ...values });
  if (!parsed.success) {
    return { error: errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values }) };
  }
  const currency = await orgCurrency(orgId);
  if (!currency) return { error: errorState("Business not found.") };
  const amountMinor = parseMoney(parsed.data.amount, currency);
  const taxMinor = parsed.data.tax === "" ? 0 : parseMoney(parsed.data.tax, currency);
  const fieldErrors: Record<string, string[]> = {};
  if (!amountMinor || amountMinor <= 0) fieldErrors.amount = ["Enter an amount like 49.95"];
  if (taxMinor === null || taxMinor < 0) fieldErrors.tax = ["Enter the VAT like 8.67, or leave it empty"];
  else if (amountMinor && taxMinor > amountMinor) fieldErrors.tax = ["The VAT is part of the total, so it can't be more"];
  if (Object.keys(fieldErrors).length) return { error: errorState("Please fix the highlighted fields.", { fieldErrors, values }) };
  return { data: { ...parsed.data, amountMinor: amountMinor as number, taxMinor: taxMinor as number } };
}

export async function createExpense(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", ...FIELDS]);
  const org = z.uuid().safeParse(values.organizationId);
  if (!org.success) return errorState("Invalid request.");
  const result = await parse(org.data, values);
  if (result.error) return { ...result.error, values: { ...values, receipt: "" } };
  const d = result.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      organization_id: org.data,
      spent_on: d.spentOn,
      supplier: d.supplier,
      description: d.description,
      category: d.category,
      amount_minor: d.amountMinor,
      tax_minor: d.taxMinor,
    })
    .select("id")
    .single();
  if (error && NOT_READY.has(error.code)) return errorState(NOT_READY_MESSAGE, { values: { ...values, receipt: "" } });
  if (error || !data) return errorState(friendlyDbError(error), { values: { ...values, receipt: "" } });

  if (d.receipt && d.receipt !== "keep") {
    const { error: receiptError } = await supabase
      .from("expense_receipts")
      .insert({ expense_id: data.id, organization_id: org.data, image: d.receipt });
    if (receiptError) console.error("[db]", receiptError.code, receiptError.message);
  }
  redirect(`/o/${org.data}/expenses?added=${data.id}`);
}

export async function updateExpense(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "expenseId", ...FIELDS]);
  const ids = z.object({ organizationId: z.uuid(), expenseId: z.uuid() }).safeParse(values);
  if (!ids.success) return errorState("Invalid request.");
  const result = await parse(ids.data.organizationId, values);
  if (result.error) return { ...result.error, values: { ...values, receipt: "keep" } };
  const d = result.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .update({
      spent_on: d.spentOn,
      supplier: d.supplier,
      description: d.description,
      category: d.category,
      amount_minor: d.amountMinor,
      tax_minor: d.taxMinor,
    })
    .eq("id", ids.data.expenseId)
    .eq("organization_id", ids.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values: { ...values, receipt: "keep" } });
  if (!data?.length) return errorState("You don't have permission to do that.");

  // "keep" leaves the photo as it is; empty removes it; a new image replaces it.
  if (d.receipt !== "keep") {
    await supabase.from("expense_receipts").delete().eq("expense_id", ids.data.expenseId).eq("organization_id", ids.data.organizationId);
    if (d.receipt) {
      const { error: receiptError } = await supabase
        .from("expense_receipts")
        .insert({ expense_id: ids.data.expenseId, organization_id: ids.data.organizationId, image: d.receipt });
      if (receiptError) return errorState("Saved, but the receipt photo could not be stored. Try a smaller photo.");
    }
  }
  refresh();
  return { status: "success", message: "Expense saved." };
}

export async function deleteExpense(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const ids = z
    .object({ organizationId: z.uuid(), expenseId: z.uuid() })
    .safeParse(formValues(formData, ["organizationId", "expenseId"]));
  if (!ids.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", ids.data.expenseId)
    .eq("organization_id", ids.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");
  redirect(`/o/${ids.data.organizationId}/expenses`);
}
