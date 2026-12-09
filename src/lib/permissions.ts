import type { OrgRole } from "@/lib/types";

/**
 * What each role may do, used ONLY to decide which controls to show.
 * The real enforcement lives in the database (RLS policies and functions);
 * hiding a button here is never relied on for security.
 */
export const can = {
  writeContacts: (role: OrgRole) => role === "owner" || role === "admin" || role === "member",
  writeLeads: (role: OrgRole) => role === "owner" || role === "admin" || role === "member",
  deleteLeads: (role: OrgRole) => role === "owner" || role === "admin",
  writeQuotes: (role: OrgRole) => role === "owner" || role === "admin" || role === "member",
  writeInvoices: (role: OrgRole) => role === "owner" || role === "admin" || role === "member",
  deleteAnyQuote: (role: OrgRole) => role === "owner" || role === "admin",
  manageInquiryForm: (role: OrgRole) => role === "owner" || role === "admin",
  manageMembers: (role: OrgRole) => role === "owner" || role === "admin",
  editSettings: (role: OrgRole) => role === "owner",
  /** The activity log (mirrors the audit log's row-level security). */
  viewActivity: (role: OrgRole) => role === "owner" || role === "admin",
  /** Roles this person may assign to others or invite with. */
  assignableRoles: (role: OrgRole): OrgRole[] =>
    role === "owner" ? ["owner", "admin", "member", "viewer"] : role === "admin" ? ["member", "viewer"] : [],
  invitableRoles: (role: OrgRole): OrgRole[] =>
    role === "owner" ? ["admin", "member", "viewer"] : role === "admin" ? ["member", "viewer"] : [],
  /** Whether `actor` may change or remove someone currently holding `target`. */
  manage: (actor: OrgRole, target: OrgRole) =>
    actor === "owner" || (actor === "admin" && (target === "member" || target === "viewer")),
};

export const ROLE_LABELS: Record<OrgRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};
