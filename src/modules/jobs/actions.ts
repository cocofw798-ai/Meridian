"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { parseMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { zonedToUtc } from "@/lib/zoned-time";

const FIELDS = ["organizationId", "title", "contactId", "quoteId", "address", "notes", "startsAt", "duration", "assignedTo", "timeZone"];

const jobInput = z.object({
  organizationId: z.uuid(),
  title: z.string().trim().min(1, "Give the job a name.").max(200, "Use at most 200 characters."),
  contactId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  quoteId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  address: z.string().trim().max(300, "Use at most 300 characters.").transform((v) => v || null),
  notes: z.string().trim().max(5000, "Use at most 5000 characters.").transform((v) => v || null),
  startsAt: z.string().trim(),
  duration: z.coerce.number().int().min(0).max(60 * 24 * 14),
  assignedTo: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  timeZone: z.string().min(1).max(64),
});

function toRow(d: z.infer<typeof jobInput>): { row: Record<string, string | null>; error?: string } {
  let starts: string | null = null;
  let ends: string | null = null;
  if (d.startsAt) {
    starts = zonedToUtc(d.startsAt, d.timeZone);
    if (!starts) return { row: {}, error: "Pick a day and time." };
    if (d.duration > 0) ends = new Date(new Date(starts).getTime() + d.duration * 60000).toISOString();
  }
  return {
    row: {
      title: d.title,
      contact_id: d.contactId,
      quote_id: d.quoteId,
      address: d.address,
      notes: d.notes,
      starts_at: starts,
      ends_at: ends,
      assigned_to: d.assignedTo,
    },
  };
}

function withDefaults(values: Record<string, string>) {
  return { contactId: "", quoteId: "", address: "", notes: "", startsAt: "", duration: "0", assignedTo: "", ...values };
}

export async function createJob(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, FIELDS);
  const parsed = jobInput.safeParse(withDefaults(values));
  if (!parsed.success) return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  const { row, error: timeError } = toRow(parsed.data);
  if (timeError) return errorState("Please fix the highlighted fields.", { fieldErrors: { startsAt: [timeError] }, values });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .insert({ organization_id: parsed.data.organizationId, ...row, title: parsed.data.title })
    .select("id")
    .single();
  if (error) return errorState(friendlyDbError(error), { values });
  redirect(`/o/${parsed.data.organizationId}/jobs/${data.id}`);
}

export async function updateJob(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "jobId"]);
  const jobId = z.uuid().safeParse(values.jobId);
  if (!jobId.success) return errorState("Invalid job.");
  const parsed = jobInput.safeParse(withDefaults(values));
  if (!parsed.success) return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  const { row, error: timeError } = toRow(parsed.data);
  if (timeError) return errorState("Please fix the highlighted fields.", { fieldErrors: { startsAt: [timeError] }, values });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({ ...row, title: parsed.data.title })
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", jobId.data)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You can't change this job.", { values });
  refresh();
  return { status: "success", message: "Job saved." };
}

const idsInput = z.object({ organizationId: z.uuid(), jobId: z.uuid() });

export async function setJobStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = idsInput
    .extend({ status: z.enum(["planned", "busy", "done", "invoiced", "cancelled"]) })
    .safeParse(formValues(formData, ["organizationId", "jobId", "status"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({ status: parsed.data.status })
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.jobId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You can't change this job.");
  refresh();
  return { status: "success" };
}

export async function deleteJob(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = idsInput.safeParse(formValues(formData, ["organizationId", "jobId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .delete()
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.jobId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You can't delete this job.");
  redirect(`/o/${parsed.data.organizationId}/jobs`);
}

// --- Checklist -----------------------------------------------------------------

export async function addChecklistItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "jobId", "body"]);
  const parsed = idsInput
    .extend({ body: z.string().trim().min(1, "Write the step first.").max(200, "Use at most 200 characters.") })
    .safeParse(values);
  if (!parsed.success) return errorState("Please fix the highlighted field.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  const supabase = await createClient();
  const { count } = await supabase
    .from("job_checklist_items")
    .select("id", { count: "exact", head: true })
    .eq("job_id", parsed.data.jobId);
  const { error } = await supabase.from("job_checklist_items").insert({
    organization_id: parsed.data.organizationId,
    job_id: parsed.data.jobId,
    body: parsed.data.body,
    position: Math.min(count ?? 0, 1000),
  });
  if (error) return errorState(friendlyDbError(error), { values });
  refresh();
  return { status: "success", values: { body: "" } };
}

export async function toggleChecklistItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({ organizationId: z.uuid(), itemId: z.uuid(), done: z.enum(["true", "false"]) })
    .safeParse(formValues(formData, ["organizationId", "itemId", "done"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("job_checklist_items")
    .update({ done: parsed.data.done === "true" })
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.itemId);
  if (error) return errorState(friendlyDbError(error));
  refresh();
  return { status: "success" };
}

export async function deleteChecklistItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), itemId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "itemId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("job_checklist_items")
    .delete()
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.itemId);
  if (error) return errorState(friendlyDbError(error));
  refresh();
  return { status: "success" };
}

// --- Time ------------------------------------------------------------------------

export async function startTimer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = idsInput.safeParse(formValues(formData, ["organizationId", "jobId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.from("time_entries").insert({ organization_id: parsed.data.organizationId, job_id: parsed.data.jobId });
  if (error?.code === "23505") return errorState("Your timer is already running on a job. Stop it first.");
  if (error) return errorState(friendlyDbError(error));
  // Busy once someone starts working.
  await supabase
    .from("jobs")
    .update({ status: "busy" })
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.jobId)
    .eq("status", "planned");
  refresh();
  return { status: "success" };
}

export async function stopTimer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), entryId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "entryId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data: entry } = await supabase.from("time_entries").select("started_at").eq("id", parsed.data.entryId).maybeSingle();
  if (!entry) return errorState("That timer is gone.");
  const started = new Date(entry.started_at).getTime();
  // At least a minute, at most the 24 hours one entry can hold.
  const end = Math.min(Math.max(Date.now(), started + 60000), started + 24 * 3600000);
  const { data, error } = await supabase
    .from("time_entries")
    .update({ ended_at: new Date(end).toISOString() })
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.entryId)
    .eq("user_id", user.id)
    .is("ended_at", null)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("That timer was already stopped.");
  refresh();
  return { status: "success", message: "Time saved." };
}

export async function addTime(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "jobId", "date", "hours", "note", "timeZone"]);
  const parsed = idsInput
    .extend({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a day."),
      hours: z
        .string()
        .trim()
        .transform((v) => Number(v.replace(",", ".")))
        .pipe(z.number().min(0.05, "Enter the hours, like 1.5.").max(24, "One entry can be up to 24 hours.")),
      note: z.string().trim().max(200, "Use at most 200 characters."),
      timeZone: z.string().min(1).max(64),
    })
    .safeParse({ note: "", ...values });
  if (!parsed.success) return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  const d = parsed.data;
  // Logged from 08:00 that day; if that runs past now, end now.
  const start = zonedToUtc(`${d.date}T08:00`, d.timeZone);
  if (!start) return errorState("Please fix the highlighted fields.", { fieldErrors: { date: ["Pick a day."] }, values });
  const minutes = Math.round(d.hours * 60);
  let startMs = new Date(start).getTime();
  let endMs = startMs + minutes * 60000;
  if (endMs > Date.now()) {
    endMs = Date.now();
    startMs = endMs - minutes * 60000;
  }
  const supabase = await createClient();
  const { error } = await supabase.from("time_entries").insert({
    organization_id: d.organizationId,
    job_id: d.jobId,
    started_at: new Date(startMs).toISOString(),
    ended_at: new Date(endMs).toISOString(),
    note: d.note || null,
  });
  if (error) return errorState(friendlyDbError(error), { values });
  refresh();
  return { status: "success", message: "Time added.", values: { hours: "", note: "" } };
}

export async function deleteTime(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), entryId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "entryId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_entries")
    .delete()
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.entryId)
    .is("invoice_id", null)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("Billed time can't be removed.");
  refresh();
  return { status: "success" };
}

/** Put the job's unbilled hours on a draft invoice, then open it. */
export async function billHours(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "jobId", "rate", "taxRate", "currency"]);
  const ids = idsInput.safeParse(values);
  const currency = z.string().regex(/^[A-Z]{3}$/).safeParse(values.currency);
  if (!ids.success || !currency.success) return errorState("Invalid request.");
  const rate = parseMoney(values.rate ?? "", currency.data);
  if (rate === null || rate <= 0) return errorState("Please fix the highlighted fields.", { fieldErrors: { rate: ["Enter your hourly rate, like 45."] }, values });
  const tax = Number((values.taxRate ?? "0").replace(",", "."));
  if (!Number.isFinite(tax) || tax < 0 || tax > 100) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: { taxRate: ["Use a VAT rate from 0 to 100."] }, values });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bill_job_hours", {
    p_job_id: ids.data.jobId,
    p_rate_minor: rate,
    p_tax_rate_bp: Math.round(tax * 100),
  });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.startsWith("no unbilled hours")) return errorState("There are no unbilled hours on this job.", { values });
    if (msg.startsWith("add a customer")) return errorState("Add a customer to the job first.", { values });
    return errorState(friendlyDbError(error), { values });
  }
  redirect(`/o/${ids.data.organizationId}/invoices/${data}`);
}

/** Make a new job from a quote (usually once it's accepted). */
export async function planJobFromQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), quoteId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "quoteId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data: quote } = await supabase
    .from("quotes")
    .select("title, contact_id")
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.quoteId)
    .maybeSingle();
  if (!quote) return errorState("Quote not found.");
  const { data, error } = await supabase
    .from("jobs")
    .insert({ organization_id: parsed.data.organizationId, title: quote.title, contact_id: quote.contact_id, quote_id: parsed.data.quoteId })
    .select("id")
    .single();
  if (error?.code === "42P01" || error?.code === "PGRST205") return errorState("Jobs are being switched on. Try again in a few minutes.");
  if (error) return errorState(friendlyDbError(error));
  redirect(`/o/${parsed.data.organizationId}/jobs/${data.id}`);
}
