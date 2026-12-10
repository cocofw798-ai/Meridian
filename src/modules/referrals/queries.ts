import "server-only";
import { isReferralCode, referralUrl } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

export type Referrals = {
  url: string;
  joined: Array<{ name: string; joinedAt: string; counts: boolean }>;
  total: number;
  /** Months of early access earned, up to 12. */
  months: number;
};

type Raw = {
  code: string;
  joined: Array<{ name: string; joined_at: string; counts: boolean }>;
  total: number;
  months: number;
};

/** The business's invite link and who joined with it. Null before the migration has run. */
export async function getReferrals(orgId: string): Promise<Referrals | null> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_referrals", { p_organization_id: orgId });
  if (error || !data) return null;
  const r = data as unknown as Raw;
  return {
    url: referralUrl(r.code),
    joined: r.joined.map((j) => ({ name: j.name, joinedAt: j.joined_at, counts: j.counts })),
    total: Number(r.total),
    months: Number(r.months),
  };
}

/** The name of the business that sent an invite link, or null. */
export async function getReferralInvite(code: unknown): Promise<string | null> {
  if (!isReferralCode(code)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_referral_invite", { p_code: code });
  if (error) return null;
  return data ?? null;
}
