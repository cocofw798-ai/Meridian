"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { adminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendTestTo } from "./push";

const device = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{40,200}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{8,100}$/),
  }),
});

type Result = { ok: true } | { ok: false; message: string };

/** Switches notifications on for this phone or computer. */
export async function saveDevice(input: unknown): Promise<Result> {
  await requireUser();
  const parsed = device.safeParse(input);
  if (!parsed.success) return { ok: false, message: "This browser sent something we can't use. Try again." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.keys.p256dh,
    p_auth: parsed.data.keys.auth,
  });
  if (error) {
    if (error.code === "PGRST202" || error.code === "PGRST205") return { ok: false, message: "Notifications are almost ready. Try again later today." };
    if (error.message.includes("too many devices")) return { ok: false, message: "Notifications are on for 20 devices already. Switch one off first." };
    console.error("[push] save failed", error.code);
    return { ok: false, message: "Couldn't switch notifications on. Try again." };
  }
  return { ok: true };
}

/** Switches notifications off for this phone or computer. */
export async function removeDevice(endpoint: unknown): Promise<Result> {
  await requireUser();
  const parsed = z.string().max(1000).safeParse(endpoint);
  if (!parsed.success) return { ok: true };
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data);
  return { ok: true };
}

/** Sends a test notification to this person's devices. */
export async function sendTest(): Promise<Result> {
  const user = await requireUser();
  if (!adminConfigured()) return { ok: false, message: "Notifications aren't switched on for Meridian yet." };
  const admin = createAdminClient();
  const { data, error } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", user.id).limit(20);
  if (error || !data?.length) return { ok: false, message: "Switch notifications on first." };
  await sendTestTo(data);
  return { ok: true };
}
