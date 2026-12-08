import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { OrgRole } from "@/lib/types";

export type Invitation = {
  id: string;
  email: string;
  role: OrgRole;
  expiresAt: string;
  createdAt: string;
  status: "pending" | "accepted" | "revoked" | "expired";
};

/** Recent invitations. RLS returns rows only to owners and admins. */
export async function listInvitations(orgId: string): Promise<Invitation[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_invitations")
    .select("id, invited_email, role, expires_at, accepted_at, revoked_at, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load invitations");

  const now = Date.now();
  return data.map((i) => ({
    id: i.id,
    email: i.invited_email,
    role: i.role,
    expiresAt: i.expires_at,
    createdAt: i.created_at,
    status: i.accepted_at
      ? "accepted"
      : i.revoked_at
        ? "revoked"
        : new Date(i.expires_at).getTime() <= now
          ? "expired"
          : "pending",
  }));
}

export type InvitationPreview = {
  organizationName: string;
  role: OrgRole;
  expiresAt: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  emailMatches: boolean;
};

export async function getInvitationPreview(token: string): Promise<InvitationPreview | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_invitation", { p_token: token });
  if (error || !data || data.length === 0) return null;
  const row = data[0];
  const statuses = ["pending", "accepted", "revoked", "expired"] as const;
  const status = statuses.find((s) => s === row.status);
  if (!status) return null;
  return {
    organizationName: row.organization_name,
    role: row.role,
    expiresAt: row.expires_at,
    status,
    emailMatches: row.email_matches,
  };
}
