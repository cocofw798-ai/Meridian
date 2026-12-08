"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { contactInput } from "./schema";

const FIELDS = ["name", "email", "phone"];
const ids = z.object({ organizationId: z.uuid(), contactId: z.uuid() });

function invalid(error: z.ZodError, values: Record<string, string>): ActionState {
  return errorState("Please fix the highlighted fields.", {
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  });
}

export async function createContact(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = contactInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  // organization_id comes from the form, but the database only accepts it if
  // the caller is an owner/admin/member of that organization (RLS WITH CHECK).
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .insert({ organization_id: orgId.data, ...parsed.data })
    .select("id")
    .single();

  if (error || !data) return errorState(friendlyDbError(error), { values });
  redirect(`/o/${orgId.data}/customers/${data.id}`);
}

export async function updateContact(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId", "contactId"]);
  const idCheck = ids.safeParse(values);
  if (!idCheck.success) return errorState("Invalid request.");
  const parsed = contactInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .update(parsed.data)
    .eq("id", idCheck.data.contactId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");

  if (error) return errorState(friendlyDbError(error), { values });
  if (!data || data.length === 0) return errorState("You don't have permission to do that.", { values });

  redirect(`/o/${idCheck.data.organizationId}/customers/${idCheck.data.contactId}`);
}

export async function deleteContact(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const idCheck = ids.safeParse(formValues(formData, ["organizationId", "contactId"]));
  if (!idCheck.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .delete()
    .eq("id", idCheck.data.contactId)
    .eq("organization_id", idCheck.data.organizationId)
    .select("id");

  if (error) return errorState(friendlyDbError(error));
  if (!data || data.length === 0) return errorState("You don't have permission to do that.");

  redirect(`/o/${idCheck.data.organizationId}/customers`);
}
