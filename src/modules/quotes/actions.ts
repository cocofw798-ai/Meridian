"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { LINE_ITEM_FIELDS, parseLineItem } from "@/lib/line-items";
import { quoteInput, statusInput } from "./schema";

const QUOTE_FIELDS = ["title", "customerName", "customerEmail", "notes", "validUntil"];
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
  const values = formValues(formData, [...LINE_ITEM_FIELDS, "organizationId", "quoteId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await quoteCurrency(idCheck.data.organizationId, idCheck.data.quoteId);
  if (!currency) return errorState("Quote not found.");
  const item = parseLineItem(values, currency);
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
  const values = formValues(formData, [...LINE_ITEM_FIELDS, "organizationId", "quoteId", "itemId"]);
  const idCheck = ids.extend({ itemId: z.uuid() }).safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await quoteCurrency(idCheck.data.organizationId, idCheck.data.quoteId);
  if (!currency) return errorState("Quote not found.");
  const item = parseLineItem(values, currency);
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

/** Copies a quote and its lines into a new draft, for repeat jobs. */
export async function duplicateQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "quoteId"]));
  if (!idCheck.success) return errorState("Invalid request.");
  const { organizationId, quoteId } = idCheck.data;

  const supabase = await createClient();
  const [{ data: q }, { data: items, error: itemsError }] = await Promise.all([
    supabase
      .from("quotes")
      .select("title, customer_name, customer_email, notes, lead_id, contact_id")
      .eq("organization_id", organizationId)
      .eq("id", quoteId)
      .maybeSingle(),
    supabase
      .from("quote_items")
      .select("position, description, quantity, unit_price_minor, tax_rate_bp")
      .eq("organization_id", organizationId)
      .eq("quote_id", quoteId)
      .order("position")
      .order("created_at"),
  ]);
  if (!q || itemsError) return errorState("Quote not found.");

  const { data: copy, error } = await supabase
    .from("quotes")
    .insert({
      organization_id: organizationId,
      title: q.title.length <= 192 ? `${q.title} (copy)` : q.title,
      customer_name: q.customer_name,
      customer_email: q.customer_email,
      notes: q.notes,
      lead_id: q.lead_id,
      contact_id: q.contact_id,
    })
    .select("id")
    .single();
  if (error || !copy) return errorState(friendlyDbError(error));

  if (items.length > 0) {
    const { error: copyError } = await supabase.from("quote_items").insert(
      items.map((i) => ({
        organization_id: organizationId,
        quote_id: copy.id,
        position: i.position,
        description: i.description,
        quantity: Number(i.quantity),
        unit_price_minor: i.unit_price_minor,
        tax_rate_bp: i.tax_rate_bp,
      })),
    );
    if (copyError) return errorState(friendlyDbError(copyError));
  }

  redirect(`/o/${organizationId}/quotes/${copy.id}`);
}
