import "server-only";
import { cacheLife } from "next/cache";

/**
 * Which sign-in providers are switched on in Supabase (Authentication >
 * Sign In / Providers). The Google button shows itself once Google is on;
 * nothing to change in the app. Checked at most once an hour.
 */
export async function googleSignInEnabled(): Promise<boolean> {
  "use cache";
  cacheLife("hours");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { external?: { google?: boolean } };
    return body.external?.google === true;
  } catch {
    return false;
  }
}
