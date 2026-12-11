"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

/** Replace a customer's link; the old one stops working. */
export async function resetPortalLink(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ contactId: z.uuid() }).safeParse(formValues(formData, ["contactId"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_customer_portal", { p_contact_id: parsed.data.contactId });
  if (error) return errorState(friendlyDbError(error));
  refresh();
  return { status: "success", message: "New link made. The old link no longer works." };
}
