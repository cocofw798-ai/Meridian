"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser, safeNextPath } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";

const code = z.string().trim().regex(/^\d{6}$/, "Type the 6 digits from your app.");

function codeError(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid") || m.includes("expired")) return "That code didn't work. Codes change every 30 seconds: type the one showing now.";
  if (m.includes("rate") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  return "Something went wrong. Please try again.";
}

/** Sign-in, second step: the code from the authenticator app. */
export async function verifySignInCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["code", "next"]);
  const parsed = code.safeParse(values.code);
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "Check the code.", { values: { next: values.next ?? "" } });

  const supabase = await createClient();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp?.[0];
  if (listError || !factor) redirect(safeNextPath(values.next));

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data });
  if (error) return errorState(codeError(error.message), { values: { next: values.next ?? "" } });
  redirect(safeNextPath(values.next));
}

/** Settings: start turning 2-step login on. Returns the key for the app. */
export async function startTwoStep(): Promise<{ ok: true; factorId: string; uri: string; secret: string } | { ok: false; message: string }> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: existing } = await supabase.auth.mfa.listFactors();
  if (existing?.totp?.length) return { ok: false, message: "2-step login is already on." };
  // Clear any setup that was started and never finished.
  for (const f of existing?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Meridian", friendlyName: `Meridian ${user.email ?? ""}`.trim() });
  if (error || !data || data.type !== "totp") {
    console.error("[2-step] enroll failed", error?.code);
    return { ok: false, message: "2-step login couldn't start. Please try again." };
  }
  return { ok: true, factorId: data.id, uri: data.totp.uri, secret: data.totp.secret };
}

/** Settings: finish turning it on with the first code. */
export async function confirmTwoStep(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["factorId", "code"]);
  const factorId = z.uuid().safeParse(values.factorId);
  if (!factorId.success) return errorState("Start again.");
  const parsed = code.safeParse(values.code);
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "Check the code.", { fieldErrors: { code: [parsed.error.issues[0]?.message ?? ""] } });

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factorId.data, code: parsed.data });
  if (error) return errorState(codeError(error.message));

  const { error: dbError } = await supabase.rpc("turn_on_two_step");
  if (dbError && dbError.code !== "PGRST202") {
    console.error("[2-step] turn on failed", dbError.code);
    return errorState("Your app is linked, but saving failed. Please try once more.");
  }
  refresh();
  return { status: "success", message: "2-step login is on. Next time you sign in, Meridian asks for a code from your app." };
}

/** Settings: turn it off. Needs a session that passed the second step. */
export async function turnOffTwoStep(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  void formData;
  const supabase = await createClient();
  const { error: dbError } = await supabase.rpc("turn_off_two_step");
  if (dbError && dbError.code !== "PGRST202") {
    if (dbError.message.includes("code from your app")) return errorState("Sign out and in again with your code first.");
    console.error("[2-step] turn off failed", dbError.code);
    return errorState("Couldn't turn it off. Please try again.");
  }
  const { data } = await supabase.auth.mfa.listFactors();
  for (const f of data?.all ?? []) {
    if (f.factor_type === "totp") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  refresh();
  return { status: "success", message: "2-step login is off." };
}
