"use server";

import { after } from "next/server";
import { notifyBusiness } from "@/modules/notifications/push";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { pickLocale, translateState } from "@/lib/i18n/public";
import { LINE_ITEM_FIELDS, parseLineItem } from "@/lib/line-items";
import { quoteInput, statusInput } from "./schema";
import { templateItemSchema } from "./templates";

const QUOTE_FIELDS = ["title", "customerName", "customerEmail", "notes", "validUntil"];
const ids = z.object({ organizationId: z.uuid(), quoteId: z.uuid() });
const optionalUuid = z.union([z.uuid(), z.literal("")]).transform((v) => (v === "" ? null : v));

const OPTION_FIELDS = ["withOptions", "package", "optional"];

/** The option fields of a line, when the form had them (after the options migration). */
function lineOptions(values: Record<string, string>): { package: number | null; optional: boolean } | null {
  if (values.withOptions !== "1") return null;
  const pkg = Number(values.package);
  return { package: Number.isInteger(pkg) && pkg >= 1 && pkg <= 3 ? pkg : null, optional: values.optional === "on" };
}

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
  const values = formValues(formData, [...QUOTE_FIELDS, "organizationId", "leadId", "contactId", "templateId"]);
  const links = z
    .object({ organizationId: z.uuid(), leadId: optionalUuid, contactId: optionalUuid, templateId: optionalUuid })
    .safeParse({ leadId: "", contactId: "", templateId: "", ...values });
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
  if (links.data.templateId) await applyTemplate(links.data.organizationId, data.id, links.data.templateId);

  redirect(`/o/${links.data.organizationId}/quotes/${data.id}`);
}

/** Copies a template's lines, options and deposit into a new quote. */
async function applyTemplate(orgId: string, quoteId: string, templateId: string) {
  const supabase = await createClient();
  const { data: t } = await supabase
    .from("quote_templates")
    .select("package_names, recommended_package, deposit_percent, items")
    .eq("organization_id", orgId)
    .eq("id", templateId)
    .maybeSingle();
  if (!t) return;
  const items = z.array(templateItemSchema).catch([]).parse(t.items);
  if (items.length) {
    const { error } = await supabase.from("quote_items").insert(
      items.map((i, n) => ({
        organization_id: orgId,
        quote_id: quoteId,
        position: n,
        description: i.description,
        quantity: i.quantity,
        unit_price_minor: i.unit_price_minor,
        tax_rate_bp: i.tax_rate_bp,
        package: i.package,
        optional: i.optional,
      })),
    );
    if (error) console.error("[quote] template lines", error.code);
  }
  const extra = {
    ...(t.package_names ? { package_names: t.package_names, recommended_package: t.recommended_package } : {}),
    ...(t.deposit_percent ? { deposit_percent: t.deposit_percent } : {}),
  };
  if (Object.keys(extra).length) await supabase.from("quotes").update(extra).eq("organization_id", orgId).eq("id", quoteId);
}

/** Saves a quote as a template: title, note, options, deposit and lines. */
export async function saveQuoteTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "quoteId", "name"]);
  const parsed = ids.extend({ name: z.string().trim().min(1, "Give the template a name").max(100, "Keep it under 100 characters") }).safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const { organizationId, quoteId, name } = parsed.data;

  const supabase = await createClient();
  const [{ data: q }, { data: items }, { data: opts }, { data: itemOpts }, { data: deposit }] = await Promise.all([
    supabase.from("quotes").select("title, notes").eq("organization_id", organizationId).eq("id", quoteId).maybeSingle(),
    supabase
      .from("quote_items")
      .select("id, description, quantity, unit_price_minor, tax_rate_bp")
      .eq("organization_id", organizationId)
      .eq("quote_id", quoteId)
      .order("position")
      .order("created_at"),
    supabase.from("quotes").select("package_names, recommended_package").eq("organization_id", organizationId).eq("id", quoteId).maybeSingle(),
    supabase.from("quote_items").select("id, package, optional").eq("organization_id", organizationId).eq("quote_id", quoteId),
    supabase.from("quotes").select("deposit_percent").eq("organization_id", organizationId).eq("id", quoteId).maybeSingle(),
  ]);
  if (!q || !items) return errorState("Quote not found.");
  const optionOf = new Map((itemOpts ?? []).map((i) => [i.id, i]));

  const { error } = await supabase.from("quote_templates").insert({
    organization_id: organizationId,
    name,
    title: q.title,
    notes: q.notes,
    package_names: opts?.package_names ?? null,
    recommended_package: opts?.recommended_package ?? null,
    deposit_percent: deposit?.deposit_percent ?? null,
    items: items.map((i) => ({
      description: i.description,
      quantity: Number(i.quantity),
      unit_price_minor: i.unit_price_minor,
      tax_rate_bp: i.tax_rate_bp,
      package: optionOf.get(i.id)?.package ?? null,
      optional: optionOf.get(i.id)?.optional ?? false,
    })),
  });
  if (error?.code === "42P01" || error?.code === "PGRST205") return errorState("Templates are being switched on. Try again in a few minutes.", { values });
  if (error) return errorState(friendlyDbError(error), { values });
  refresh();
  return { status: "success", message: `Saved as “${name}”. Pick it when you start a new quote.` };
}

export async function deleteQuoteTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), templateId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "templateId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quote_templates")
    .delete()
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.templateId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");
  refresh();
  return { status: "success" };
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
  const values = formValues(formData, [...LINE_ITEM_FIELDS, ...OPTION_FIELDS, "organizationId", "quoteId"]);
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
    ...lineOptions(values),
  });
  if (error) return errorState(friendlyDbError(error), { values });

  refresh();
  // Keep the tax rate and option for the next line; clear the rest.
  return { status: "success", values: { taxRate: values.taxRate ?? "", package: values.package ?? "" } };
}

export async function updateQuoteItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...LINE_ITEM_FIELDS, ...OPTION_FIELDS, "organizationId", "quoteId", "itemId"]);
  const idCheck = ids.extend({ itemId: z.uuid() }).safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const currency = await quoteCurrency(idCheck.data.organizationId, idCheck.data.quoteId);
  if (!currency) return errorState("Quote not found.");
  const item = parseLineItem(values, currency);
  if (item.error) return errorState("Please fix the highlighted fields.", { fieldErrors: item.error, values });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quote_items")
    .update({ ...item.data, ...lineOptions(values) })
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

function answerError(message: string): string {
  const msg = message.toLowerCase();
  if (msg.startsWith("this quote has already been answered")) return "This quote has already been answered.";
  if (msg.startsWith("this quote has expired")) return "This quote has expired. Please contact the business for a new one.";
  if (msg.startsWith("quote not found")) return "This quote is no longer available.";
  if (msg.startsWith("type your full name")) return "Type your full name to accept.";
  if (msg.startsWith("this quote is closed")) return "This quote is closed for messages.";
  if (msg.startsWith("choose one of the options")) return "Choose one of the options first.";
  if (msg.startsWith("too many messages")) return "You've sent several messages just now. Please wait a few minutes.";
  if (msg.startsWith("write a message")) return "Write a message first.";
  if (msg.includes("too long")) return "That's a bit long. Please shorten it.";
  return "Something went wrong. Please try again.";
}

/** Public: the customer accepts (signing with their name) or declines (optionally saying why). */
export async function respondToQuote(prev: ActionState, formData: FormData): Promise<ActionState> {
  return translateState(await answerQuote(prev, formData), pickLocale(null, formData.get("lang")));
}

async function answerQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["key", "answer", "name", "reason"]);
  const parsed = z
    .object({
      key: z.string().regex(/^[0-9a-f]{32}$/),
      answer: z.enum(["accept", "decline"]),
      name: z.string().trim().max(120, "Use at most 120 characters."),
      reason: z.string().trim().max(1000, "Use at most 1000 characters."),
    })
    .safeParse(values);
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    if (fieldErrors.name || fieldErrors.reason) return errorState("Please fix the highlighted field.", { fieldErrors, values });
    return errorState("This quote is not available.");
  }
  const { key, answer, name, reason } = parsed.data;
  if (answer === "accept" && !name) {
    return errorState("Type your full name to accept.", { fieldErrors: { name: ["Type your full name to accept."] }, values });
  }

  // The customer's choices, when the quote offers options or extras.
  const pkg = Number(formData.get("package"));
  const extras = formData
    .getAll("extra")
    .filter((v): v is string => typeof v === "string" && z.uuid().safeParse(v).success)
    .slice(0, 100);
  const choices =
    answer === "accept" && (formData.has("package") || formData.has("choices"))
      ? { p_package: Number.isInteger(pkg) && pkg >= 1 && pkg <= 3 ? pkg : undefined, p_extras: extras }
      : {};

  const supabase = await createClient();
  let { error } = await supabase.rpc("answer_quote", {
    p_public_key: key,
    p_accept: answer === "accept",
    p_name: name || undefined,
    p_reason: reason || undefined,
    ...choices,
  });
  // Until the database is updated, fall back to the plain answer.
  if (error?.code === "PGRST202") {
    ({ error } = await supabase.rpc("respond_to_quote", { p_public_key: key, p_accept: answer === "accept" }));
  }
  if (error) {
    if (answerError(error.message).startsWith("Something")) console.error("[quote] respond failed", error.code);
    return errorState(answerError(error.message), { values });
  }

  const accepted = answer === "accept";
  after(() =>
    notifyBusiness("quote", key, ({ organizationId, targetId }) => ({
      title: accepted ? "Quote accepted" : "Quote declined",
      body: `${name || "Your customer"} ${accepted ? "accepted your quote. Time to plan the job." : "declined your quote."}`,
      url: targetId ? `/o/${organizationId}/quotes/${targetId}` : `/o/${organizationId}/quotes`,
      tag: `quote-${key}`,
    })),
  );
  refresh();
  return { status: "success" };
}

/** Public: the customer asks a question or for a change, from the quote link. */
export async function askAboutQuote(prev: ActionState, formData: FormData): Promise<ActionState> {
  return translateState(await postQuestion(prev, formData), pickLocale(null, formData.get("lang")));
}

async function postQuestion(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["key", "body"]);
  const parsed = z
    .object({
      key: z.string().regex(/^[0-9a-f]{32}$/),
      body: z.string().trim().min(1, "Write a message first.").max(2000, "Use at most 2000 characters."),
    })
    .safeParse(values);
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    if (fieldErrors.body) return errorState(fieldErrors.body[0] ?? "Check your message.", { fieldErrors, values });
    return errorState("This quote is not available.");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("post_quote_message", { p_public_key: parsed.data.key, p_body: parsed.data.body });
  if (error) {
    if (error.code === "PGRST202") return errorState("Messages aren't available yet. Please contact the business directly.", { values });
    if (answerError(error.message).startsWith("Something")) console.error("[quote] message failed", error.code);
    return errorState(answerError(error.message), { values });
  }

  const text = parsed.data.body.slice(0, 140);
  const quoteKey = parsed.data.key;
  after(() =>
    notifyBusiness("quote", quoteKey, ({ organizationId, targetId }) => ({
      title: "A customer asked about a quote",
      body: text,
      url: targetId ? `/o/${organizationId}/quotes/${targetId}` : `/o/${organizationId}/quotes`,
      tag: `quote-msg-${quoteKey}`,
    })),
  );
  refresh();
  return { status: "success", message: "Sent. The business will see your message." };
}

/** The business answers the customer on a sent quote. */
export async function replyToQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "quoteId", "body"]);
  const parsed = ids
    .extend({ body: z.string().trim().min(1, "Write a reply first.").max(2000, "Use at most 2000 characters.") })
    .safeParse(values);
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    if (fieldErrors.body) return errorState(fieldErrors.body[0] ?? "Check your reply.", { fieldErrors, values });
    return errorState("Invalid request.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("quote_messages")
    .insert({ organization_id: parsed.data.organizationId, quote_id: parsed.data.quoteId, body: parsed.data.body });
  if (error) return errorState(friendlyDbError(error), { values });

  refresh();
  return { status: "success", message: "Reply posted on the quote." };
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
  // Options arrive with a later migration; copy them when they exist.
  const [{ data: opts, error: optsError }, { data: itemOpts }] = await Promise.all([
    supabase.from("quotes").select("package_names, recommended_package").eq("organization_id", organizationId).eq("id", quoteId).maybeSingle(),
    supabase.from("quote_items").select("position, package, optional").eq("organization_id", organizationId).eq("quote_id", quoteId).order("position").order("created_at"),
  ]);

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
      items.map((i, n) => ({
        organization_id: organizationId,
        quote_id: copy.id,
        position: i.position,
        description: i.description,
        quantity: Number(i.quantity),
        unit_price_minor: i.unit_price_minor,
        tax_rate_bp: i.tax_rate_bp,
        ...(itemOpts && !optsError ? { package: itemOpts[n]?.package ?? null, optional: itemOpts[n]?.optional ?? false } : {}),
      })),
    );
    if (copyError) return errorState(friendlyDbError(copyError));
  }
  if (opts?.package_names) {
    await supabase
      .from("quotes")
      .update({ package_names: opts.package_names, recommended_package: opts.recommended_package })
      .eq("organization_id", organizationId)
      .eq("id", copy.id);
  }

  redirect(`/o/${organizationId}/quotes/${copy.id}`);
}

const depositInput = z.object({
  organizationId: z.uuid(),
  quoteId: z.uuid(),
  depositPercent: z.union([z.literal(""), z.coerce.number().int().min(1).max(99)]).transform((v) => (v === "" ? null : v)),
});

/** The share asked for upfront. The invoice made from the quote keeps it. */
export async function setQuoteDeposit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = depositInput.safeParse(formValues(formData, ["organizationId", "quoteId", "depositPercent"]));
  if (!parsed.success) return errorState("Choose a deposit between 1% and 99%.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .update({ deposit_percent: parsed.data.depositPercent })
    .eq("id", parsed.data.quoteId)
    .eq("organization_id", parsed.data.organizationId)
    .select("id");
  if (error?.code === "42703" || error?.code === "PGRST204") return errorState("Deposits are being switched on. Try again in a few minutes.");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success", message: parsed.data.depositPercent ? `Deposit set to ${parsed.data.depositPercent}%.` : "No deposit." };
}

const optionsInput = z.object({
  organizationId: z.uuid(),
  quoteId: z.uuid(),
  mode: z.enum(["set", "clear"]),
  name1: z.string().trim().max(60, "Keep it under 60 characters"),
  name2: z.string().trim().max(60, "Keep it under 60 characters"),
  name3: z.string().trim().max(60, "Keep it under 60 characters"),
  recommended: z.string(),
});

/** Offer two or three options ("Good / Better / Best"), rename them, pick the recommended one, or stop offering them. */
export async function setQuoteOptions(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "quoteId", "mode", "name1", "name2", "name3", "recommended"]);
  const parsed = optionsInput.safeParse({ name1: "", name2: "", name3: "", recommended: "", ...values });
  if (!parsed.success) return invalid(parsed.error, values);
  const d = parsed.data;
  const supabase = await createClient();

  let names: string[] | null = null;
  let recommended: number | null = null;
  if (d.mode === "set") {
    if (!d.name1 || !d.name2) {
      return errorState("Name at least two options.", {
        fieldErrors: { ...(d.name1 ? {} : { name1: ["Give it a name"] }), ...(d.name2 ? {} : { name2: ["Give it a name"] }) },
        values,
      });
    }
    names = d.name3 ? [d.name1, d.name2, d.name3] : [d.name1, d.name2];
    const r = Number(d.recommended);
    recommended = Number.isInteger(r) && r >= 1 && r <= names.length ? r : null;
    if (names.length === 2) {
      const { count } = await supabase
        .from("quote_items")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", d.organizationId)
        .eq("quote_id", d.quoteId)
        .eq("package", 3);
      if (count) return errorState("Some lines belong to the third option. Move or remove them first.", { values });
    }
  }

  const { data, error } = await supabase
    .from("quotes")
    .update({ package_names: names, recommended_package: recommended })
    .eq("organization_id", d.organizationId)
    .eq("id", d.quoteId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You don't have permission to do that.");
  refresh();
  return { status: "success", message: d.mode === "set" ? "Options saved." : "Options removed. Every line counts again." };
}

/**
 * The guided first quote: customer, job and one price in a single form. Makes
 * the quote with that line, sends it (so its link works) and opens it on the
 * share panel. If sending is refused (a plan limit), the draft still opens.
 */
export async function createFirstQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "title", "customerName", "customerEmail", "unitPrice", "taxRate"]);
  const org = z.uuid().safeParse(values.organizationId);
  if (!org.success) return errorState("Invalid request.");
  const parsed = quoteInput.safeParse({ ...values, notes: "", validUntil: "" });
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data: o } = await supabase.from("organizations").select("currency_code").eq("id", org.data).maybeSingle();
  if (!o) return errorState("Invalid request.");
  const item = parseLineItem({ description: parsed.data.title, quantity: "1", unitPrice: values.unitPrice ?? "", taxRate: values.taxRate || "0" }, o.currency_code);
  if (item.error) return errorState("Please fix the highlighted fields.", { fieldErrors: item.error, values });

  const { data, error } = await supabase
    .from("quotes")
    .insert({ organization_id: org.data, ...toRow(parsed.data) })
    .select("id")
    .single();
  if (error || !data) return errorState(friendlyDbError(error), { values });
  const line = await supabase.from("quote_items").insert({ organization_id: org.data, quote_id: data.id, position: 0, ...item.data });
  if (!line.error) await supabase.from("quotes").update({ status: "sent" }).eq("id", data.id).eq("organization_id", org.data);

  redirect(`/o/${org.data}/quotes/${data.id}`);
}
