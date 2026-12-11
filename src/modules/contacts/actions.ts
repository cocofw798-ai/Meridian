"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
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

const importRow = z.object({
  name: z.string().trim().min(1).max(200),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .transform((v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? v : null)),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^0-9+()./ -]/g, "").trim().slice(0, 40) || null),
});

/** Add many customers at once (from a spreadsheet). Skips rows without a name and people already there. */
export async function importContacts(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const orgId = z.uuid().safeParse(formData.get("organizationId"));
  if (!orgId.success) return errorState("Invalid organization.");
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("rows") ?? "[]"));
  } catch {
    return errorState("The list could not be read. Try again.");
  }
  if (!Array.isArray(raw) || raw.length === 0) return errorState("There's nothing to import yet.");
  if (raw.length > 1000) return errorState("Import up to 1000 customers at a time.");

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase.from("contacts").select("name, email, phone").eq("organization_id", orgId.data).limit(20000);
  if (readError) return errorState(friendlyDbError(readError));
  const emails = new Set(existing.map((c) => c.email?.toLowerCase()).filter(Boolean));
  const namePhones = new Set(existing.map((c) => `${c.name.toLowerCase()}|${(c.phone ?? "").replace(/\D/g, "")}`));

  const rows: Array<{ organization_id: string; name: string; email: string | null; phone: string | null }> = [];
  let skipped = 0;
  for (const r of raw) {
    const parsed = importRow.safeParse({ name: "", email: "", phone: "", ...(typeof r === "object" && r ? r : {}) });
    if (!parsed.success) {
      skipped++;
      continue;
    }
    const { name, email, phone } = parsed.data;
    const key = `${name.toLowerCase()}|${(phone ?? "").replace(/\D/g, "")}`;
    if ((email && emails.has(email)) || namePhones.has(key)) {
      skipped++;
      continue;
    }
    if (email) emails.add(email);
    namePhones.add(key);
    rows.push({ organization_id: orgId.data, name, email, phone });
  }
  if (!rows.length) return errorState(`Nothing new to add. ${skipped} skipped (already there or missing a name).`);

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from("contacts").insert(rows.slice(i, i + 200));
    if (error) {
      return errorState(i ? `Added ${i}, then stopped: ${friendlyDbError(error)}` : friendlyDbError(error));
    }
  }
  refresh();
  return { status: "success", message: `Added ${rows.length} customer${rows.length === 1 ? "" : "s"}.${skipped ? ` Skipped ${skipped} (already there or missing a name).` : ""}` };
}
