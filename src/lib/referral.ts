import { env } from "@/lib/env";

/** Invite codes: 8 characters, no 0/o or 1/l/i. Matches the database check. */
export const REFERRAL_CODE = /^[a-hjkmnp-z2-9]{8}$/;

export function isReferralCode(value: unknown): value is string {
  return typeof value === "string" && REFERRAL_CODE.test(value);
}

export function referralUrl(code: string): string {
  return `${env.siteUrl}/r/${code}`;
}

/** Holds an invite code while someone signs up with Google. */
export const REF_COOKIE = "meridian_ref";
