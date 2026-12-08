import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

export type Contact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
};

const COLUMNS = "id, name, email, phone, created_at, updated_at";

type Row = { id: string; name: string; email: string | null; phone: string | null; created_at: string; updated_at: string };

function toContact(r: Row): Contact {
  return { id: r.id, name: r.name, email: r.email, phone: r.phone, createdAt: r.created_at, updatedAt: r.updated_at };
}

/**
 * Every query filters by organization_id explicitly AND is limited by RLS.
 * The explicit filter keeps results scoped to the organization in the URL
 * for users who belong to several; RLS guarantees nobody sees other tenants.
 */
export async function listContacts(orgId: string, search?: string): Promise<Contact[]> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();

  let query = supabase.from("contacts").select(COLUMNS).eq("organization_id", orgId).order("name").limit(200);

  const term = search?.trim().slice(0, 100);
  if (term) {
    // Escape LIKE wildcards and PostgREST filter syntax characters.
    const safe = term.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/[,()"]/g, " ");
    query = query.or(`name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error("Could not load contacts");
  return data.map(toContact);
}

export async function getContact(orgId: string, contactId: string): Promise<Contact> {
  if (!z.uuid().safeParse(contactId).success) notFound();
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .select(COLUMNS)
    .eq("organization_id", orgId)
    .eq("id", contactId)
    .maybeSingle();
  if (error) throw new Error("Could not load contact");
  if (!data) notFound();
  return toContact(data);
}

export async function countContacts(orgId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("contacts")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId);
  if (error) throw new Error("Could not count contacts");
  return count ?? 0;
}
