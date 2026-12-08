"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";

const createInput = z.object({
  organizationId: z.uuid(),
  email: z.email("Enter a valid email address.").trim().toLowerCase().max(254),
  role: z.enum(["admin", "member", "viewer"], "Choose a role."),
});

/**
 * Creates an invitation and returns the one-time link. The token is shown
 * once and never stored in plaintext (the database keeps only its hash).
 */
export async function createInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "email", "role"]);
  const parsed = createInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invitation", {
    p_organization_id: parsed.data.organizationId,
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  });
  if (error || !data?.[0]) return errorState(friendlyDbError(error), { values });

  refresh();
  return {
    status: "success",
    message: `Invitation created for ${parsed.data.email}. Copy the link and send it to them. It works once and expires in 7 days.`,
    data: { link: `${env.siteUrl}/invite/${data[0].token}` },
  };
}

export async function revokeInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z.object({ invitationId: z.uuid() }).safeParse(formValues(formData, ["invitationId"]));
  if (!parsed.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { p_invitation_id: parsed.data.invitationId });
  if (error) return errorState(friendlyDbError(error));

  refresh();
  return { status: "success", message: "Invitation revoked." };
}

/** All checks (expiry, single use, verified matching email) happen in the database. */
export async function acceptInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({ token: z.string().regex(/^[0-9a-f]{64}$/) })
    .safeParse(formValues(formData, ["token"]));
  if (!parsed.success) return errorState("This invitation link is not valid.");

  const supabase = await createClient();
  const { data: orgId, error } = await supabase.rpc("accept_invitation", { p_token: parsed.data.token });
  if (error || !orgId) return errorState(friendlyDbError(error));

  redirect(`/o/${orgId}`);
}
