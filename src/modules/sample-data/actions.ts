"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";

const input = z.object({ organizationId: z.uuid() });

export async function loadSampleData(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = input.safeParse(formValues(formData, ["organizationId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("load_sample_data", { p_organization_id: parsed.data.organizationId });
  if (error) return errorState(friendlyDbError(error));
  refresh();
  return { status: "success" };
}

export async function removeSampleData(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = input.safeParse(formValues(formData, ["organizationId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_sample_data", { p_organization_id: parsed.data.organizationId });
  if (error) return errorState(friendlyDbError(error));
  refresh();
  return { status: "success" };
}
