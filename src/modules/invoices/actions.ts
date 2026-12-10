"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { LINE_ITEM_FIELDS, parseLineItem } from "@/lib/line-items";
import { invoiceInput, invoiceStatusInput } from "./schema";

const FIELDS = ["title", "customerName", "customerEmail", "customerAddress", "notes", "dueDate"];
const ids = z.object({ organizationId: z.uuid(), invoiceId: z.uuid() });
const optionalUuid = z.union([z.uuid(), z.literal("")]).transform((v) => (v === "" ? null : v));

function invalid(error: z.ZodError, values: Record<string, string>): ActionState {
  return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(error).fieldErrors, values });
}

function toRow(d: z.infer<typeof invoiceInput>) {
  return {
    title: d.title,
    customer_name: d.customerName,
    customer_email: d.customerEmail,
    customer_address: d.customerAddress,
    notes: d.notes,
    due_date: d.dueDate,
  };
}

export async function createInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId", "contactId"]);
  const links = z.object({ organizationId: z.uuid(), contactId: optionalUuid }).safeParse({ contactId: "", ...values });
  if (!links.success) return errorState("Invalid request.");
  const parsed = invoiceInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .insert({ organization_id: links.data.organizationId, contact_id: links.data.contactId, ...toRow(parsed.data) })
    .select("id")
    .single();
  if (error || !data) return errorState(friendlyDbError(error), { values });

  redirect(`/o/${links.data.organizationId}/invoices/${data.id}`);
}

export async function invoiceQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({ organizationId: z.uuid(), quoteId: z.uuid() })
    .safeParse(formValues(formData, ["organizationId", "quoteId"]));
  if (!parsed.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data: invoiceId, error } = await supabase.rpc("create_invoice_from_quote", { p_quote_id: parsed.data.quoteId });
  if (error || !invoiceId) return errorState(friendlyDbError(error));

  redirect(`/o/${parsed.data.organizationId}/invoices/${invoiceId}`);
}

export async function updateInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId", "invoiceId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const parsed = invoiceInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .update(toRow(parsed.data))
    .eq("id", idCheck.data.invoiceId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You don't have permission to do that.", { values });

  refresh();
  return { status: "success", message: "Invoice saved." };
}

async function invoiceCurrency(orgId: string, invoiceId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("invoices")
    .select("currency_code")
    .eq("organization_id", orgId)
    .eq("id", invoiceId)
    .maybeSingle();
  return data?.currency_code ?? null;
}

export async function addInvoiceItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...LINE_ITEM_FIELDS, "organizationId", "invoiceId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await invoiceCurrency(idCheck.data.organizationId, idCheck.data.invoiceId);
  if (!currency) return errorState("Invoice not found.");
  const item = parseLineItem(values, currency);
  if (item.error) return errorState("Please fix the highlighted fields.", { fieldErrors: item.error, values });

  const supabase = await createClient();
  const { count } = await supabase
    .from("invoice_items")
    .select("id", { count: "exact", head: true })
    .eq("invoice_id", idCheck.data.invoiceId);
  const { error } = await supabase.from("invoice_items").insert({
    organization_id: idCheck.data.organizationId,
    invoice_id: idCheck.data.invoiceId,
    position: Math.min(count ?? 0, 1000),
    ...item.data,
  });
  if (error) return errorState(friendlyDbError(error), { values });

  refresh();
  return { status: "success", values: { taxRate: values.taxRate ?? "" } };
}

export async function updateInvoiceItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...LINE_ITEM_FIELDS, "organizationId", "invoiceId", "itemId"]);
  const idCheck = ids.extend({ itemId: z.uuid() }).safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await invoiceCurrency(idCheck.data.organizationId, idCheck.data.invoiceId);
  if (!currency) return errorState("Invoice not found.");
  const item = parseLineItem(values, currency);
  if (item.error) return errorState("Please fix the highlighted fields.", { fieldErrors: item.error, values });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoice_items")
    .update(item.data)
    .eq("id", idCheck.data.itemId)
    .eq("invoice_id", idCheck.data.invoiceId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You don't have permission to do that.", { values });

  refresh();
  return { status: "success" };
}

export async function deleteInvoiceItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.extend({ itemId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "invoiceId", "itemId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoice_items")
    .delete()
    .eq("id", idCheck.data.itemId)
    .eq("invoice_id", idCheck.data.invoiceId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success" };
}

export async function setInvoiceStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "invoiceId", "status"]);
  const idCheck = ids.safeParse(values);
  const status = invoiceStatusInput.safeParse(values.status);
  if (!idCheck.success || !status.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .update({ status: status.data })
    .eq("id", idCheck.data.invoiceId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success" };
}

export async function deleteInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "invoiceId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .delete()
    .eq("id", idCheck.data.invoiceId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("Invoices that were sent can't be deleted. Mark it as void instead.");

  redirect(`/o/${idCheck.data.organizationId}/invoices`);
}

/**
 * Copies an invoice and its lines into a new draft, for repeat work and
 * regular customers. The copy gets its own number and dates when sent.
 */
export async function duplicateInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "invoiceId"]));
  if (!idCheck.success) return errorState("Invalid request.");
  const { organizationId, invoiceId } = idCheck.data;

  const supabase = await createClient();
  const [{ data: inv }, { data: items, error: itemsError }] = await Promise.all([
    supabase
      .from("invoices")
      .select("title, customer_name, customer_email, customer_address, notes, contact_id")
      .eq("organization_id", organizationId)
      .eq("id", invoiceId)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("position, description, quantity, unit_price_minor, tax_rate_bp")
      .eq("organization_id", organizationId)
      .eq("invoice_id", invoiceId)
      .order("position")
      .order("created_at"),
  ]);
  if (!inv || itemsError) return errorState("Invoice not found.");

  const { data: copy, error } = await supabase
    .from("invoices")
    .insert({
      organization_id: organizationId,
      title: inv.title,
      customer_name: inv.customer_name,
      customer_email: inv.customer_email,
      customer_address: inv.customer_address,
      notes: inv.notes,
      contact_id: inv.contact_id,
    })
    .select("id")
    .single();
  if (error || !copy) return errorState(friendlyDbError(error));

  if (items.length > 0) {
    const { error: copyError } = await supabase.from("invoice_items").insert(
      items.map((i) => ({
        organization_id: organizationId,
        invoice_id: copy.id,
        position: i.position,
        description: i.description,
        quantity: Number(i.quantity),
        unit_price_minor: i.unit_price_minor,
        tax_rate_bp: i.tax_rate_bp,
      })),
    );
    if (copyError) {
      // Don't leave a half-copied draft behind.
      await supabase.from("invoices").delete().eq("organization_id", organizationId).eq("id", copy.id);
      return errorState(friendlyDbError(copyError));
    }
  }

  redirect(`/o/${organizationId}/invoices/${copy.id}`);
}

const scheduleInput = z.object({
  organizationId: z.uuid(),
  invoiceId: z.uuid(),
  everyMonths: z.coerce.number().pipe(z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)])),
  startDate: z.iso.date("Choose a date."),
});

/** Pro: copy this invoice as a new draft every 1, 3, 6 or 12 months. */
export async function saveInvoiceSchedule(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "invoiceId", "everyMonths", "startDate"]);
  const parsed = scheduleInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }
  const { organizationId, invoiceId, everyMonths, startDate } = parsed.data;
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("invoice_schedules")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("invoice_id", invoiceId)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("invoice_schedules").update({ every_months: everyMonths, start_date: startDate }).eq("id", existing.id)
    : await supabase.from("invoice_schedules").insert({
        organization_id: organizationId,
        invoice_id: invoiceId,
        every_months: everyMonths,
        start_date: startDate,
        // Set by the database from the start date.
        next_date: startDate,
      });
  if (error) return errorState(friendlyDbError(error), { values });
  refresh();
  return { status: "success", message: "Repeat saved. The copy waits for you as a draft on the day." };
}

export async function stopInvoiceSchedule(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), invoiceId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "invoiceId"]));
  if (!parsed.success) return errorState("Something went wrong. Please try again.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoice_schedules")
    .delete()
    .eq("organization_id", parsed.data.organizationId)
    .eq("invoice_id", parsed.data.invoiceId);
  if (error) return errorState(friendlyDbError(error));
  refresh();
  return { status: "success", message: "Repeat stopped." };
}
