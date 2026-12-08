"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";

const roleSchema = z.enum(["owner", "admin", "member", "viewer"]);

/** Authorization is decided by the change_member_role database function. */
export async function changeMemberRole(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({ membershipId: z.uuid(), role: roleSchema })
    .safeParse(formValues(formData, ["membershipId", "role"]));
  if (!parsed.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("change_member_role", {
    p_membership_id: parsed.data.membershipId,
    p_role: parsed.data.role,
  });
  if (error) return errorState(friendlyDbError(error));

  refresh();
  return { status: "success", message: "Role updated." };
}

/** Remove someone else, or leave (when the membership is your own). */
export async function removeMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = z
    .object({ membershipId: z.uuid(), userId: z.uuid() })
    .safeParse(formValues(formData, ["membershipId", "userId"]));
  if (!parsed.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_membership_id: parsed.data.membershipId });
  if (error) return errorState(friendlyDbError(error));

  if (parsed.data.userId === user.id) redirect("/organizations");
  refresh();
  return { status: "success", message: "Member removed." };
}
