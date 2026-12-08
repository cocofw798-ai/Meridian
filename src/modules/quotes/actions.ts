"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { parseMoney, parsePercentToBp, parseQuantity } from "@/lib/money";
import { itemText, quoteInput, statusInput } from "./schema";

const QUOTE_FIELDS = ["title", "customerName", "customerEmail", "notes", "validUntil"];
const ITEM_FIELDS = ["description", "quantity", "unitPrice", "taxRate"];
const ids = z.object({ organizationId: z.uuid(), quoteId: z.uuid() });
const optionalUuid = z.union([z.uuid(), z.literal("")]).transform((v) => (v === "" ? null : v));

function invalid(error: z.ZodError, values: Record<string, string>): ActionState {
  return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(error).fieldErrors, values });
}

function toRow(d: z.infer<typeof quoteInput>) {
  return {
    title: d.title,
    customer_name: d.customerName,
    customer_email: d.customerEmail,
    notes: d.notes,
    valid_until: d.validUntil,
  };
}

export async function createQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...QUOTE_FIELDS, "organizationId", "leadId", "contactId"]);
  const links = z
    .object({ organizationId: z.uuid(), leadId: optionalUuid, contactId: optionalUuid })
    .safeParse({ leadId: "", contactId: "", ...values });
  if (!links.success) return errorState("Invalid request.");
  const parsed = quoteInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .insert({
      organization_id: links.data.organizationId,
      lead_id: links.data.leadId,
      contact_id: links.data.contactId,
      ...toRow(parsed.data),
    })
    .select("id")
    .single();
  if (error || !data) return errorState(friendlyDbError(error), { values });

  redirect(`/o/${links.data.organizationId}/quotes/${data.id}`);
}

export async function updateQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...QUOTE_FIELDS, "organizationId", "quoteId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const parsed = quoteInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .update(toRow(parsed.data))
    .eq("id", idCheck.data.quoteId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You don't have permission to do that.", { values });

  refresh();
  return { status: "success", message: "Quote saved." };
}

/** Parse a line's text inputs into database values, or field errors. */
function parseItem(values: Record<string, string>, currency: string) {
  const text = itemText.safeParse(values);
  if (!text.success) return { error: z.flattenError(text.error).fieldErrors };
  const quantity = parseQuantity(text.data.quantity);
  const unitPrice = parseMoney(text.data.unitPrice, currency);
  const taxRate = parsePercentToBp(text.data.taxRate);
  const fieldErrors: Record<string, string[]> = {};
  if (quantity === null) fieldErrors.quantity = ["Use a number above 0, like 1 or 2.5."];
  if (unitPrice === null) fieldErrors.unitPrice = ["Enter an amount, like 120 or 99.50."];
  if (taxRate === null) fieldErrors.taxRate = ["Use a percentage from 0 to 100."];
  if (quantity === null || unitPrice === null || taxRate === null) return { error: fieldErrors };
  return {
    // At most two decimals, so the JSON number round-trips exactly into numeric(12,2).
    data: { description: text.data.description, quantity: Number(quantity), unit_price_minor: unitPrice, tax_rate_bp: taxRate },
  };
}

async function quoteCurrency(orgId: string, quoteId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("quotes")
    .select("currency_code")
    .eq("organization_id", orgId)
    .eq("id", quoteId)
    .maybeSingle();
  return data?.currency_code ?? null;
}

export async function addQuoteItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...ITEM_FIELDS, "organizationId", "quoteId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await quoteCurrency(idCheck.data.organizationId, idCheck.data.quoteId);
  if (!currency) return errorState("Quote not found.");
  const item = parseItem(values, currency);
  if (item.error) return errorState("Please fix the highlighted fields.", { fieldErrors: item.error, values });

  const supabase = await createClient();
  const { count } = await supabase
    .from("quote_items")
    .select("id", { count: "exact", head: true })
    .eq("quote_id", idCheck.data.quoteId);
  const { error } = await supabase.from("quote_items").insert({
    organization_id: idCheck.data.organizationId,
    quote_id: idCheck.data.quoteId,
    position: Math.min(count ?? 0, 1000),
    ...item.data,
  });
  if (error) return errorState(friendlyDbError(error), { values });

  refresh();
  // Keep the tax rate for the next line; clear the rest.
  return { status: "success", values: { taxRate: values.taxRate ?? "" } };
}

export async function updateQuoteItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...ITEM_FIELDS, "organizationId", "quoteId", "itemId"]);
  const idCheck = ids.extend({ itemId: z.uuid() }).safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await quoteCurrency(idCheck.data.organizationId, idCheck.data.quoteId);
  if (!currency) return errorState("Quote not found.");
  const item = parseItem(values, currency);
  if (item.error) return errorState("Please fix the highlighted fields.", { fieldErrors: item.error, values });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quote_items")
    .update(item.data)
    .eq("id", idCheck.data.itemId)
    .eq("quote_id", idCheck.data.quoteId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You don't have permission to do that.", { values });

  refresh();
  return { status: "success" };
}

export async function deleteQuoteItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.extend({ itemId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "quoteId", "itemId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quote_items")
    .delete()
    .eq("id", idCheck.data.itemId)
    .eq("quote_id", idCheck.data.quoteId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success" };
}

export async function setQuoteStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "quoteId", "status"]);
  const idCheck = ids.safeParse(values);
  const status = statusInput.safeParse(values.status);
  if (!idCheck.success || !status.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .update({ status: status.data })
    .eq("id", idCheck.data.quoteId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success" };
}

export async function deleteQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "quoteId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .delete()
    .eq("id", idCheck.data.quoteId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("Only owners and admins can delete quotes that were sent.");

  redirect(`/o/${idCheck.data.organizationId}/quotes`);
}

/** Public: the customer accepts or declines from the quote link. */
export async function respondToQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["key", "answer"]);
  const parsed = z
    .object({ key: z.string().regex(/^[0-9a-f]{32}$/), answer: z.enum(["accept", "decline"]) })
    .safeParse(values);
  if (!parsed.success) return errorState("This quote is not available.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_quote", {
    p_public_key: parsed.data.key,
    p_accept: parsed.data.answer === "accept",
  });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.startsWith("this quote has already been answered")) return errorState("This quote has already been answered.");
    if (msg.startsWith("this quote has expired")) return errorState("This quote has expired. Please contact the business for a new one.");
    if (msg.startsWith("quote not found")) return errorState("This quote is no longer available.");
    console.error("[quote] respond failed", error.code);
    return errorState("Something went wrong. Please try again.");
  }

  refresh();
  return { status: "success" };
}
