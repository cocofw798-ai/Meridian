"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, type ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";

export async function markFeedback(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return errorState("Not found.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("founder_mark_feedback", { p_id: id.data, p_done: formData.get("done") === "1" });
  if (error) return errorState("Couldn't save that.");
  refresh();
  return { status: "success" };
}

export async function moderatePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("postId"));
  const action = z.enum(["remove", "keep", "suspend", "unsuspend"]).safeParse(formData.get("action"));
  if (!id.success || !action.success) return errorState("Not found.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("founder_moderate", { p_post_id: id.data, p_action: action.data });
  if (error) return errorState("Couldn't save that.");
  refresh();
  return { status: "success" };
}
