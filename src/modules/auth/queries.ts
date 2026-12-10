import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** The signed-in person's display name, or null when they haven't given one. */
export const getMyDisplayName = cache(async (): Promise<string | null> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  const name = data?.display_name?.trim();
  return name ? name : null;
});
