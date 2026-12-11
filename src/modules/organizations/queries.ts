import "server-only";
import { LOGO_PATTERN } from "@/lib/logo";
import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { OrgRole } from "@/lib/types";

export type OrganizationSummary = {
  id: string;
  name: string;
  currencyCode: string;
  timezone: string;
  role: OrgRole;
};

/** Organizations the signed-in user belongs to (RLS limits rows to theirs). */
export const listMyOrganizations = cache(async (): Promise<OrganizationSummary[]> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_memberships")
    .select("role, organizations!inner(id, name, currency_code, timezone)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) throw new Error("Could not load organizations");

  return data.map((row) => ({
    id: row.organizations.id,
    name: row.organizations.name,
    currencyCode: row.organizations.currency_code,
    timezone: row.organizations.timezone,
    role: row.role,
  }));
});

export type OrganizationContext = {
  userId: string;
  organization: {
    id: string;
    name: string;
    currencyCode: string;
    timezone: string;
    createdAt: string;
  };
  role: OrgRole;
};

/**
 * Resolves an organization from the URL for the signed-in user. Returns 404
 * unless the user is a member: an ID in the URL is never trusted on its own.
 */
export const getOrganizationContext = cache(async (orgId: string): Promise<OrganizationContext> => {
  if (!z.uuid().safeParse(orgId).success) notFound();

  const user = await requireUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_memberships")
    .select("role, organizations!inner(id, name, currency_code, timezone, created_at)")
    .eq("organization_id", orgId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new Error("Could not load organization");
  if (!data) notFound();

  return {
    userId: user.id,
    role: data.role,
    organization: {
      id: data.organizations.id,
      name: data.organizations.name,
      currencyCode: data.organizations.currency_code,
      timezone: data.organizations.timezone,
      createdAt: data.organizations.created_at,
    },
  };
});

export type PaymentSettings = { details: string | null; termsDays: number };

/** How customers pay this organization (shown on invoices). */
export async function getPaymentSettings(orgId: string): Promise<PaymentSettings> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("payment_details, payment_terms_days")
    .eq("id", orgId)
    .maybeSingle();
  if (error || !data) throw new Error("Could not load payment settings");
  return { details: data.payment_details, termsDays: data.payment_terms_days };
}

export type Branding = { available: boolean; brandColor: string | null; paymentLink: string | null };

/** Pro: brand colour and pay-online link. Unavailable until the plans migration has run. */
export async function getBranding(orgId: string): Promise<Branding> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").select("brand_color, payment_link").eq("id", orgId).maybeSingle();
  if (error || !data) return { available: false, brandColor: null, paymentLink: null };
  return { available: true, brandColor: data.brand_color, paymentLink: data.payment_link };
}

export type PublicBranding = { sentWith: boolean; brandColor: string | null; paymentLink: string | null; reviewLink: string | null };

/** How a customer-facing quote or invoice should look. Free (or unknown): "Sent with Meridian". */
export async function getPublicBranding(publicKey: string): Promise<PublicBranding> {
  const fallback = { sentWith: true, brandColor: null, paymentLink: null, reviewLink: null };
  if (!/^[0-9a-f]{32}$/.test(publicKey)) return fallback;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_branding", { p_public_key: publicKey });
  if (error || !data || typeof data !== "object") return fallback;
  const b = data as { sent_with?: boolean; brand_color?: string | null; payment_link?: string | null; review_link?: string | null };
  return {
    sentWith: b.sent_with !== false,
    brandColor: typeof b.brand_color === "string" && /^#[0-9a-f]{6}$/.test(b.brand_color) ? b.brand_color : null,
    paymentLink: typeof b.payment_link === "string" && /^https:\/\/[^\s<>"]+$/.test(b.payment_link) ? b.payment_link : null,
    reviewLink: typeof b.review_link === "string" && /^https:\/\/[^\s<>"]+$/.test(b.review_link) ? b.review_link : null,
  };
}

export type BusinessDetails = { address: string | null; taxId: string | null; phone: string | null; email: string | null };

export async function getBusinessDetails(orgId: string): Promise<BusinessDetails> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("business_address, tax_id, contact_phone, contact_email")
    .eq("id", orgId)
    .maybeSingle();
  if (error || !data) throw new Error("Could not load business details");
  return { address: data.business_address, taxId: data.tax_id, phone: data.contact_phone, email: data.contact_email };
}

export async function getMonthlyGoal(orgId: string): Promise<number | null> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").select("monthly_goal_minor").eq("id", orgId).maybeSingle();
  if (error || !data) throw new Error("Could not load goal");
  return data.monthly_goal_minor;
}

export type DocumentDefaults = {
  logo: string | null;
  quoteNotes: string | null;
  invoiceNotes: string | null;
  quoteValidDays: number | null;
};

const NO_DEFAULTS: DocumentDefaults = { logo: null, quoteNotes: null, invoiceNotes: null, quoteValidDays: null };

/**
 * Logo and the standard texts for new quotes and invoices. Empty when the
 * database has not been updated yet, so pages keep working meanwhile.
 */
export const getDocumentDefaults = cache(async (orgId: string, withLogo = true): Promise<DocumentDefaults> => {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select(withLogo ? "logo, quote_default_notes, invoice_default_notes, quote_valid_days" : "quote_default_notes, invoice_default_notes, quote_valid_days")
    .eq("id", orgId)
    .maybeSingle();
  if (error || !data) return NO_DEFAULTS;
  const row = data as unknown as { logo?: string | null; quote_default_notes: string | null; invoice_default_notes: string | null; quote_valid_days: number | null };
  return {
    logo: row.logo ?? null,
    quoteNotes: row.quote_default_notes,
    invoiceNotes: row.invoice_default_notes,
    quoteValidDays: row.quote_valid_days,
  };
});

/** The logo behind a public link (sent quote or invoice, enabled form), if any. */
export async function getPublicLogo(publicKey: string): Promise<string | null> {
  if (!/^[0-9a-f]{32}$/.test(publicKey)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_logo", { p_public_key: publicKey });
  if (error || typeof data !== "string" || !LOGO_PATTERN.test(data)) return null;
  return data;
}

/** Whether the organization has a logo (without loading the image). */
export async function hasLogo(orgId: string): Promise<boolean> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").select("id").eq("id", orgId).not("logo", "is", null).maybeSingle();
  return !error && data !== null;
}

export type OrganizationPulse = {
  newLeads: number;
  quotesOut: number;
  quotesOutMinor: number;
  unpaid: number;
  unpaidMinor: number;
  overdue: number;
};

const PULSE_ROWS = 1000;

/** A business's vital signs for the businesses page: what's waiting and what's owed. */
export async function getOrganizationPulse(org: { id: string; timezone: string }): Promise<OrganizationPulse> {
  const supabase = await createClient();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: org.timezone });
  const [leads, quotes, invoices] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("organization_id", org.id).eq("status", "new"),
    supabase.from("quotes").select("total_minor").eq("organization_id", org.id).eq("status", "sent").limit(PULSE_ROWS),
    supabase.from("invoices").select("total_minor, due_date").eq("organization_id", org.id).eq("status", "sent").limit(PULSE_ROWS),
  ]);
  if (leads.error || quotes.error || invoices.error) throw new Error("Could not load business summary");

  const sum = (rows: Array<{ total_minor: number | null }>) => rows.reduce((n, r) => n + (r.total_minor ?? 0), 0);
  return {
    newLeads: leads.count ?? 0,
    quotesOut: quotes.data.length,
    quotesOutMinor: sum(quotes.data),
    unpaid: invoices.data.length,
    unpaidMinor: sum(invoices.data),
    overdue: invoices.data.filter((i) => i.due_date !== null && i.due_date < today).length,
  };
}
