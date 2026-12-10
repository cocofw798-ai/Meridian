import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { LeadSource, LeadStatus } from "@/lib/types";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { LEAD_STATUSES } from "./schema";

export type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string | null;
  source: LeadSource;
  status: LeadStatus;
  statusChangedAt: string;
  contactId: string | null;
  createdAt: string;
};

export type LeadNote = {
  id: string;
  body: string;
  authorId: string | null;
  authorName: string | null;
  createdAt: string;
};

const COLUMNS = "id, name, email, phone, company, message, source, status, status_changed_at, contact_id, created_at";

type Row = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string | null;
  source: LeadSource;
  status: LeadStatus;
  status_changed_at: string;
  contact_id: string | null;
  created_at: string;
};

function toLead(r: Row): Lead {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    company: r.company,
    message: r.message,
    source: r.source,
    status: r.status,
    statusChangedAt: r.status_changed_at,
    contactId: r.contact_id,
    createdAt: r.created_at,
  };
}

export function parseStatusFilter(value: unknown): LeadStatus | "open" | "all" {
  if (value === "all") return "all";
  return LEAD_STATUSES.find((s) => s === value) ?? "open";
}

/** Leads of one organization. RLS limits rows to organizations you belong to. */
export async function listLeads(orgId: string, filter: LeadStatus | "open" | "all"): Promise<Lead[]> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  let query = supabase
    .from("leads")
    .select(COLUMNS)
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (filter === "open") query = query.in("status", ["new", "contacted", "quoted"]);
  else if (filter !== "all") query = query.eq("status", filter);

  const { data, error } = await query;
  if (error) throw new Error("Could not load leads");
  return data.map(toLead);
}

export async function countLeadsByStatus(orgId: string): Promise<Record<LeadStatus, number>> {
  const supabase = await createClient();
  const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<LeadStatus, number>;
  const results = await Promise.all(
    LEAD_STATUSES.map((status) =>
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .eq("status", status),
    ),
  );
  results.forEach((r, i) => {
    if (r.error) throw new Error("Could not count leads");
    counts[LEAD_STATUSES[i]] = r.count ?? 0;
  });
  return counts;
}

export async function getLead(orgId: string, leadId: string): Promise<Lead> {
  if (!z.uuid().safeParse(leadId).success) notFound();
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .select(COLUMNS)
    .eq("organization_id", orgId)
    .eq("id", leadId)
    .maybeSingle();
  if (error) throw new Error("Could not load lead");
  if (!data) notFound();
  return toLead(data);
}

export async function listLeadNotes(orgId: string, leadId: string): Promise<LeadNote[]> {
  const supabase = await createClient();
  const [{ data: notes, error }, { data: members, error: membersError }] = await Promise.all([
    supabase
      .from("lead_notes")
      .select("id, body, author_id, created_at")
      .eq("organization_id", orgId)
      .eq("lead_id", leadId)
      .order("created_at", { ascending: true }),
    supabase.rpc("get_organization_members", { p_organization_id: orgId }),
  ]);
  if (error || membersError) throw new Error("Could not load notes");

  const names = new Map(members.map((m) => [m.user_id, m.display_name ?? m.email]));
  return notes.map((n) => ({
    id: n.id,
    body: n.body,
    authorId: n.author_id,
    authorName: n.author_id ? (names.get(n.author_id) ?? "Former member") : null,
    createdAt: n.created_at,
  }));
}

/** Leads nobody has contacted yet (for the navigation badge). */
export async function countNewLeads(orgId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("status", "new");
  return error ? 0 : (count ?? 0);
}

/** Team: who a lead is given to. Unavailable until the plans migration has run. */
export async function getLeadAssignee(orgId: string, leadId: string): Promise<{ available: boolean; userId: string | null }> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.from("leads").select("assigned_to").eq("organization_id", orgId).eq("id", leadId).maybeSingle();
  if (error || !data) return { available: false, userId: null };
  return { available: true, userId: data.assigned_to };
}

/** Team: ids of the leads given to someone. Null if unavailable. */
export async function listAssignedLeadIds(orgId: string, userId: string): Promise<Set<string> | null> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.from("leads").select("id").eq("organization_id", orgId).eq("assigned_to", userId).limit(500);
  if (error) return null;
  return new Set(data.map((r) => r.id));
}
