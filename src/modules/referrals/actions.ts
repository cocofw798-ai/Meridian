"use server";

import { redirect } from "next/navigation";
import { errorState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { isReferralCode } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";

/**
 * Signed in and opened someone's invite link: remember it on the account,
 * so the next business you build counts as invited by them.
 */
export async function acceptReferral(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const code = formData.get("code");
  if (!isReferralCode(code)) return errorState("This invite link doesn't work.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { ref: code } });
  if (error) {
    console.error("[referrals] could not save invite", error.code);
    return errorState("Something went wrong. Please try again.");
  }
  redirect("/organizations/new");
}
