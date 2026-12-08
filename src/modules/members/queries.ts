import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { OrgRole } from "@/lib/database.types";

export type Member = {
  membershipId: string;
  userId: string;
  role: OrgRole;
  displayName: string | null;
  email: string;
  joinedAt: string;
};

/** Members of an organization. The database returns nothing to non-members. */
export async function listMembers(orgId: string): Promise<Member[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_organization_members", { p_organization_id: orgId });
  if (error) throw new Error("Could not load members");
  return data.map((m) => ({
    membershipId: m.membership_id,
    userId: m.user_id,
    role: m.role,
    displayName: m.display_name,
    email: m.email,
    joinedAt: m.joined_at,
  }));
}
