import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import type { MoneyInvoice, MoneyQuote } from "./money";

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

/**
 * The quotes and invoices behind the customer list, kept small: only what's
 * needed to add up each customer. Columns from later migrations are left out
 * until they exist.
 */
export async function listCustomerMoney(orgId: string): Promise<{ invoices: MoneyInvoice[]; quotes: MoneyQuote[] }> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const BASE = "contact_id, status, total_minor, due_date, created_at";
  const TIERS = [", paid_minor, credited_minor, credit_for", ", paid_minor", ""];
  type InvRow = {
    contact_id: string | null;
    status: MoneyInvoice["status"];
    total_minor: number;
    due_date: string | null;
    created_at: string;
    paid_minor?: number;
    credited_minor?: number;
    credit_for?: string | null;
  };
  const loadInvoices = async () => {
    for (const extra of TIERS) {
      const res = await supabase
        .from("invoices")
        .select(BASE + extra)
        .eq("organization_id", orgId)
        .not("contact_id", "is", null)
        .in("status", ["sent", "paid"])
        .limit(5000);
      if (res.error?.code === "42703") continue;
      if (res.error) throw new Error("Could not load customer invoices");
      return res.data as unknown as InvRow[];
    }
    return [];
  };
  const [inv, quotes] = await Promise.all([
    loadInvoices(),
    supabase
      .from("quotes")
      .select("contact_id, status, total_minor, created_at")
      .eq("organization_id", orgId)
      .not("contact_id", "is", null)
      .limit(5000),
  ]);
  if (quotes.error) throw new Error("Could not load customer quotes");
  return {
    invoices: inv.map((r) => ({
      contactId: r.contact_id,
      status: r.status,
      totalMinor: r.total_minor,
      paidMinor: r.paid_minor ?? 0,
      creditedMinor: r.credited_minor ?? 0,
      creditFor: r.credit_for ?? null,
      dueDate: r.due_date,
      createdAt: r.created_at,
    })),
    quotes: quotes.data.map((q) => ({ contactId: q.contact_id, status: q.status, totalMinor: q.total_minor, createdAt: q.created_at })),
  };
}
