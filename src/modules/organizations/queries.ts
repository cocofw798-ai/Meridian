import "server-only";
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
