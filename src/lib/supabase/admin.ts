import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

/**
 * The secret key bypasses Row Level Security. It is used for two things only:
 * recording a Stripe subscription in organization_billing, after the server
 * has checked it with Stripe, and sending phone notifications (through
 * functions granted to the server alone). Never import this into anything
 * that runs in the browser, and never use it for data people send.
 */
function secretKey(): string | undefined {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || undefined;
}

export function adminConfigured(): boolean {
  return Boolean(secretKey());
}

export function createAdminClient() {
  const key = secretKey();
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(env.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
