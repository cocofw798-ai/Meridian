"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";

/** Anyone signed in: tell the founder what to improve. */
export async function sendFeedback(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["message", "page", "organizationId"]);
  const message = z.string().trim().min(1, "Write a few words first.").max(2000, "Use at most 2000 characters.").safeParse(values.message);
  if (!message.success) return errorState(message.error.issues[0]?.message ?? "Check your message.", { values });
  const page = z.string().regex(/^\/[^\s]{0,199}$/).safeParse(values.page);
  const org = z.uuid().safeParse(values.organizationId);

  const supabase = await createClient();
  const { error } = await supabase.from("feedback").insert({
    message: message.data,
    page: page.success ? page.data : null,
    organization_id: org.success ? org.data : null,
  });
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return errorState("Feedback opens later today. Please try again then.", { values });
    if (error.message.includes("too much feedback")) return errorState("Thanks! That's plenty for today. Send more tomorrow.", { values });
    console.error("[feedback] failed", error.code);
    return errorState("Couldn't send it. Please try again.", { values });
  }
  return { status: "success", message: "Thank you! The founder reads every message." };
}
