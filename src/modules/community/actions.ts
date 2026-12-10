"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, safeNextPath } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { credentialInput, messageInput, postInput, profileInput, reportInput } from "./schema";

function invalid(error: z.ZodError, values: Record<string, string>): ActionState {
  return errorState("Please fix the highlighted fields.", {
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  });
}

const PROFILE_FIELDS = ["name", "headline", "about", "location", "website", "open_to_work", "accepts_messages"];

export async function saveCommunityProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, PROFILE_FIELDS);
  const parsed = profileInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("community_profiles")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) return errorState(friendlyDbError(readError), { values });

  const { error } = existing
    ? await supabase.from("community_profiles").update(parsed.data).eq("user_id", user.id)
    : await supabase.from("community_profiles").insert({ user_id: user.id, ...parsed.data });
  if (error) return errorState(friendlyDbError(error), { values });

  redirect(existing ? `/community/u/${user.id}` : "/community/profile?welcome=1#credentials");
}

export async function deleteCommunityProfile(): Promise<ActionState> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("community_profiles").delete().eq("user_id", user.id);
  if (error) return errorState(friendlyDbError(error));
  redirect("/community");
}

const CREDENTIAL_FIELDS = ["kind", "place", "title", "degree", "field", "status", "start_year", "end_year"];

export async function addCredential(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, CREDENTIAL_FIELDS);
  const parsed = credentialInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase.from("community_credentials").insert({ user_id: user.id, ...parsed.data });
  if (error) return errorState(friendlyDbError(error), { values });
  redirect("/community/profile#credentials");
}

export async function deleteCredential(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("credentialId"));
  if (!id.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.from("community_credentials").delete().eq("id", id.data).eq("user_id", user.id);
  if (error) return errorState(friendlyDbError(error));
  redirect("/community/profile#credentials");
}

export async function createPost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, ["body", "organizationId"]);
  const parsed = postInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  // business_name is filled in by the database, and only for a business you belong to.
  const { error } = await supabase
    .from("community_posts")
    .insert({ author_id: user.id, body: parsed.data.body, organization_id: parsed.data.organizationId });
  if (error) return errorState(friendlyDbError(error), { values });
  redirect("/community");
}

export async function deletePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("postId"));
  if (!id.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.from("community_posts").delete().eq("id", id.data).eq("author_id", user.id);
  if (error) return errorState(friendlyDbError(error));
  redirect(safeNextPath(formData.get("next"), "/community"));
}

export async function reportPost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, ["reason", "details"]);
  const id = z.uuid().safeParse(formData.get("postId"));
  if (!id.success) return errorState("Invalid request.");
  const parsed = reportInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase
    .from("community_reports")
    .insert({ reporter_id: user.id, post_id: id.data, reason: parsed.data.reason, details: parsed.data.details });
  // Reporting the same post twice is fine: it's already hidden for you.
  if (error && error.code !== "23505") return errorState(friendlyDbError(error), { values });
  redirect(`${safeNextPath(formData.get("next"), "/community")}?reported=1`);
}

export async function reportPerson(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, ["reason", "details"]);
  const id = z.uuid().safeParse(formData.get("userId"));
  if (!id.success || id.data === user.id) return errorState("Invalid request.");
  const parsed = reportInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase
    .from("community_reports")
    .insert({ reporter_id: user.id, reported_user_id: id.data, reason: parsed.data.reason, details: parsed.data.details });
  if (error) return errorState(friendlyDbError(error), { values });
  redirect(`/community/u/${id.data}?reported=1`);
}

export async function blockPerson(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("userId"));
  if (!id.success || id.data === user.id) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.from("community_blocks").insert({ blocker_id: user.id, blocked_id: id.data });
  if (error && error.code !== "23505") return errorState(friendlyDbError(error));
  redirect("/community?blocked=1");
}

export async function unblockPerson(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("userId"));
  if (!id.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.from("community_blocks").delete().eq("blocker_id", user.id).eq("blocked_id", id.data);
  if (error) return errorState(friendlyDbError(error));
  redirect(safeNextPath(formData.get("next"), "/community/profile#blocked"));
}

export async function sendMessage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["to", "body"]);
  const parsed = messageInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, { body: values.body ?? "" });

  const supabase = await createClient();
  const { data: threadId, error } = await supabase.rpc("community_send_message", { p_to: parsed.data.to, p_body: parsed.data.body });
  if (error || !threadId) return errorState(friendlyDbError(error), { values: { body: values.body ?? "" } });
  redirect(`/messages/${threadId}#latest`);
}

/** Called by the conversation page once it's on screen. */
export async function markThreadRead(threadId: string): Promise<void> {
  await requireUser();
  const id = z.uuid().safeParse(threadId);
  if (!id.success) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("community_mark_read", { p_thread_id: id.data });
  if (error) console.error("[community] mark read", error.code, error.message);
}
