"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { CONTACT_EMAIL } from "@/components/site-footer";
import { requireUser, safeNextPath } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { isReferralCode, REF_COOKIE } from "@/lib/referral";
import { TWO_STEP_PATH } from "@/lib/two-step";
import { newPasswordInput, profileInput, resetRequestInput, signInInput, signUpInput } from "./schema";

function invalid(error: z.ZodError, values: Record<string, string>): ActionState {
  return errorState("Please fix the highlighted fields.", {
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  });
}

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["displayName", "email", "password", "next", "ref"]);
  const parsed = signUpInput.safeParse(values);
  const echo = { displayName: values.displayName ?? "", email: values.email ?? "", next: values.next ?? "", ref: values.ref ?? "" };
  if (!parsed.success) return invalid(parsed.error, echo);

  const next = safeNextPath(values.next);
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${env.siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`,
      // An invite link's code: the first business they build counts as invited.
      data: { display_name: parsed.data.displayName, ...(isReferralCode(values.ref) ? { ref: values.ref } : {}) },
    },
  });

  if (error) {
    if (error.code === "weak_password") {
      return errorState(error.message, { values: echo });
    }
    // The confirmation email could not be sent (Supabase's test sender only
    // mails the project team, and has a low hourly limit).
    if (error.code === "email_address_not_authorized" || error.code === "over_email_send_rate_limit") {
      console.error("[auth] sign-up email not sent", error.code);
      return errorState(`We couldn't send your confirmation email just now. Please try again in an hour, or email ${CONTACT_EMAIL} and we'll set you up.`, { values: echo });
    }
    if (error.status === 429) {
      return errorState("Too many attempts. Please wait a few minutes and try again.", { values: echo });
    }
    console.error("[auth] sign-up failed", error.code);
    return errorState("We couldn't create your account. Please try again.", { values: echo });
  }

  // Same outcome whether or not the address was already registered, so the
  // form cannot be used to discover who has an account.
  redirect("/check-email");
}

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["email", "password", "next"]);
  const parsed = signInInput.safeParse(values);
  const echo = { email: values.email ?? "", next: values.next ?? "" };
  if (!parsed.success) return invalid(parsed.error, echo);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    if (error.code === "email_not_confirmed") {
      return errorState("Please confirm your email address first. Check your inbox for the link.", { values: echo });
    }
    if (error.status === 429) {
      return errorState("Too many attempts. Please wait a few minutes and try again.", { values: echo });
    }
    return errorState("Incorrect email or password.", { values: echo });
  }

  // 2-step login on: ask for the code from their app next.
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.nextLevel === "aal2" && level.currentLevel !== "aal2") {
    redirect(`${TWO_STEP_PATH}?next=${encodeURIComponent(safeNextPath(values.next))}`);
  }

  redirect(safeNextPath(values.next));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["email"]);
  const parsed = resetRequestInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.siteUrl}/auth/confirm?next=/reset-password`,
  });
  if (error?.status === 429) {
    return errorState("Too many requests. Please wait a few minutes and try again.", { values });
  }
  if (error) console.error("[auth] reset request failed", error.code);

  // Always the same answer: never reveal whether an account exists.
  return {
    status: "success",
    message: "If an account exists for that address, we've sent a link to reset the password.",
  };
}

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["password", "confirmPassword"]);
  const parsed = newPasswordInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, {});

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return errorState("Choose a password you haven't used here before.");
    if (error.code === "weak_password") return errorState(error.message);
    console.error("[auth] password update failed", error.code);
    return errorState("We couldn't update your password. Please request a new reset link.");
  }

  redirect("/organizations");
}

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, ["displayName"]);
  const parsed = profileInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", user.id);

  if (error) return errorState("We couldn't save your profile.", { values });
  refresh();
  return { status: "success", message: "Profile saved." };
}

/** The name step after signing in: save the name, then carry on. */
export async function saveWelcomeName(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData, ["displayName", "next"]);
  const parsed = profileInput.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", user.id)
    .select("id");

  if (error || !data?.length) return errorState("We couldn't save your name. Please try again.", { values });
  redirect(safeNextPath(values.next));
}

/** Continue with Google (only offered when Google is switched on in Supabase). */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNextPath(formData.get("next"));
  const ref = formData.get("ref");
  if (isReferralCode(ref)) {
    // Google can't carry the invite code; keep it for the moment they come back.
    (await cookies()).set(REF_COOKIE, ref, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 3600, path: "/" });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${env.siteUrl}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) {
    console.error("[auth] google failed", error?.code);
    redirect("/login?error=google");
  }
  redirect(data.url);
}
