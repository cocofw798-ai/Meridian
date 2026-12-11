import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth";
import { isReferralCode, REF_COOKIE } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Landing point for links in Supabase emails (sign-up confirmation and
 * password recovery). Supports both the default PKCE "code" links and
 * "token_hash" links from customised email templates.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const supabase = await createClient();

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  }

  if (!ok) {
    return NextResponse.redirect(new URL("/login?error=link", origin));
  }

  // Signed up with Google through an invite link: keep the invite code, as
  // the email sign-up does. Only for accounts made in the last hour.
  const ref = request.cookies.get(REF_COOKIE)?.value;
  if (isReferralCode(ref)) {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    const fresh = user && Date.now() - new Date(user.created_at).getTime() < 60 * 60 * 1000;
    if (fresh && !user.user_metadata?.ref) await supabase.auth.updateUser({ data: { ref } });
  }
  const res = NextResponse.redirect(new URL(next, origin));
  if (ref !== undefined) res.cookies.delete(REF_COOKIE);
  return res;
}
