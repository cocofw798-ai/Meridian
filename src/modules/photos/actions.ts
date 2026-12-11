"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_MAX_LENGTH } from "./limits";

const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const input = z.object({
  organizationId: z.uuid(),
  parentField: z.enum(["quoteId", "invoiceId", "jobId"]),
  parentId: z.uuid(),
  image: z.string().max(PHOTO_MAX_LENGTH, "That photo is too large").regex(PHOTO, "Pick a photo first"),
  caption: z.string().trim().max(200, "Keep it under 200 characters"),
});

const COLUMN = { quoteId: "quote_id", invoiceId: "invoice_id", jobId: "job_id" } as const;

/** Adds a photo (already shrunk in the browser) to a quote, invoice or job. */
export async function addDocumentPhoto(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "parentField", "parentId", "image", "caption"]);
  const parsed = input.safeParse({ caption: "", ...values });
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    return errorState(fieldErrors.image?.[0] ?? "Please fix the highlighted field.", { fieldErrors, values: { caption: values.caption ?? "" } });
  }
  const d = parsed.data;
  const supabase = await createClient();
  const { count } = await supabase
    .from("document_photos")
    .select("id", { count: "exact", head: true })
    .eq(COLUMN[d.parentField], d.parentId);
  const { error } = await supabase.from("document_photos").insert({
    organization_id: d.organizationId,
    // Only the one column, so quote and invoice photos keep working before the jobs update.
    ...(d.parentField === "quoteId" ? { quote_id: d.parentId } : d.parentField === "invoiceId" ? { invoice_id: d.parentId } : { job_id: d.parentId }),
    image: d.image,
    caption: d.caption || null,
    position: Math.min(count ?? 0, 100),
  });
  if (error?.code === "42P01" || error?.code === "PGRST205") return errorState("Photos are being switched on. Try again in a few minutes.");
  if (error) return errorState(friendlyDbError(error), { values: { caption: d.caption } });
  refresh();
  return { status: "success", values: { caption: "" } };
}

export async function removeDocumentPhoto(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ organizationId: z.uuid(), photoId: z.uuid() }).safeParse(formValues(formData, ["organizationId", "photoId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("document_photos")
    .delete()
    .eq("organization_id", parsed.data.organizationId)
    .eq("id", parsed.data.photoId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");
  refresh();
  return { status: "success" };
}
