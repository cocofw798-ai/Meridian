import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in person's display name: a string, null when their profile has
 * no name yet, or undefined when the profile couldn't be read (then nobody is
 * sent to the name step, so it can never loop).
 */
export const getMyDisplayName = cache(async (): Promise<string | null | undefined> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  if (error || !data) return undefined;
  const name = data.display_name?.trim();
  return name ? name : null;
});

/** The name Google (or another sign-in provider) gave us, to prefill the name step. */
export async function getProviderName(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const meta = (data?.claims?.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta.full_name, meta.name].find((v): v is string => typeof v === "string" && v.trim().length > 0);
  return name ? name.trim().slice(0, 100) : null;
}
