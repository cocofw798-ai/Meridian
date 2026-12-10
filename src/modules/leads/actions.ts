"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { leadInput, noteInput, statusInput } from "./schema";

const FIELDS = ["name", "email", "phone", "company", "message"];
const ids = z.object({ organizationId: z.uuid(), leadId: z.uuid() });

function invalid(error: z.ZodError, values: Record<string, string>): ActionState {
  return errorState("Please fix the highlighted fields.", {
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  });
}

export async function createLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = leadInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .insert({ organization_id: orgId.data, source: "manual", ...parsed.data })
    .select("id")
    .single();
  if (error || !data) return errorState(friendlyDbError(error), { values });

  redirect(`/o/${orgId.data}/leads/${data.id}`);
}

export async function updateLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId", "leadId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const parsed = leadInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .update(parsed.data)
    .eq("id", idCheck.data.leadId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("You don't have permission to do that.", { values });

  refresh();
  return { status: "success", message: "Lead saved." };
}

export async function setLeadStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "leadId", "status"]);
  const idCheck = ids.safeParse(values);
  const status = statusInput.safeParse(values.status);
  if (!idCheck.success || !status.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .update({ status: status.data })
    .eq("id", idCheck.data.leadId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success" };
}

export async function convertLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "leadId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data: contactId, error } = await supabase.rpc("convert_lead_to_contact", {
    p_lead_id: idCheck.data.leadId,
  });
  if (error || !contactId) return errorState(friendlyDbError(error));

  redirect(`/o/${idCheck.data.organizationId}/customers/${contactId}`);
}

export async function deleteLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "leadId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .delete()
    .eq("id", idCheck.data.leadId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("Only owners and admins can delete leads.");

  redirect(`/o/${idCheck.data.organizationId}/leads`);
}

export async function addLeadNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "leadId", "body"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const parsed = noteInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase.from("lead_notes").insert({
    organization_id: idCheck.data.organizationId,
    lead_id: idCheck.data.leadId,
    body: parsed.data.body,
  });
  if (error) return errorState(friendlyDbError(error), { values });

  refresh();
  return { status: "success", values: { body: "" } };
}

export async function deleteLeadNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({ organizationId: z.uuid(), noteId: z.uuid() })
    .safeParse(formValues(formData, ["organizationId", "noteId"]));
  if (!parsed.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lead_notes")
    .delete()
    .eq("id", parsed.data.noteId)
    .eq("organization_id", parsed.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You can only delete your own notes.");

  refresh();
  return { status: "success" };
}

const assignInput = z.object({
  organizationId: z.uuid(),
  leadId: z.uuid(),
  assignee: z.union([z.literal(""), z.uuid()]),
});

/** Team: give a lead to someone in the business (or to nobody). */
export async function assignLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = assignInput.safeParse(formValues(formData, ["organizationId", "leadId", "assignee"]));
  if (!parsed.success) return errorState("Choose someone from the list.");
  const { organizationId, leadId, assignee } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .update({ assigned_to: assignee || null })
    .eq("organization_id", organizationId)
    .eq("id", leadId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You can't change this lead.");
  refresh();
  return { status: "success", message: assignee ? "Lead given." : "Nobody has this lead now." };
}
