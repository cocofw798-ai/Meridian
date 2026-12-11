import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** The private link key for a customer's page. Null before the migration. */
export async function getPortalKey(orgId: string, contactId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("contacts").select("portal_key").eq("organization_id", orgId).eq("id", contactId).maybeSingle();
  if (error || !data) return null;
  return (data as { portal_key?: string }).portal_key ?? null;
}

const docBase = {
  number: z.number().nullable(),
  title: z.string(),
  status: z.string(),
  total_minor: z.number(),
  currency_code: z.string(),
  public_key: z.string().regex(/^[0-9a-f]{32}$/),
};

const portalSchema = z.object({
  business: z.string(),
  logo: z.string().nullable().catch(null),
  brand_color: z.string().regex(/^#[0-9a-f]{6}$/).nullable().catch(null),
  sent_with: z.boolean().catch(true),
  customer: z.string(),
  quotes: z.array(z.object({ ...docBase, valid_until: z.string().nullable(), date: z.string() })).catch([]),
  invoices: z
    .array(z.object({ ...docBase, credit: z.boolean().catch(false), issue_date: z.string().nullable(), due_date: z.string().nullable() }))
    .catch([]),
});

export type CustomerPortal = z.infer<typeof portalSchema>;

/** Everything sent to one customer, by their private link. */
export async function getCustomerPortal(key: string): Promise<CustomerPortal | null> {
  if (!/^[0-9a-f]{32}$/.test(key)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_customer_portal", { p_key: key });
  if (error || !data) return null;
  const parsed = portalSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
