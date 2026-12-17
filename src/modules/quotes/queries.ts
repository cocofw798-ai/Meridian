import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { QuoteStatus } from "@/lib/types";
import { publicBusinessSchema } from "@/modules/organizations/schema";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { QUOTE_STATUSES } from "./schema";

export type QuoteListItem = {
  id: string;
  number: number;
  title: string;
  customerName: string;
  status: QuoteStatus;
  totalMinor: number;
  currencyCode: string;
  createdAt: string;
  statusChangedAt: string;
  viewCount: number;
  /** Last day the price holds (null: no end date). */
  validUntil: string | null;
};

export type QuoteItem = {
  id: string;
  position: number;
  description: string;
  quantity: number;
  unitPriceMinor: number;
  taxRateBp: number;
  subtotalMinor: number;
  taxMinor: number;
  /** Which option (1–3) the line belongs to; null = every option. */
  package: number | null;
  /** An extra the customer may tick when accepting. */
  optional: boolean;
};

export type QuoteOptions = {
  /** False until the quote options migration has run. */
  ready: boolean;
  /** Two or three option names, or null when the quote has none. */
  names: string[] | null;
  recommended: number | null;
  /** What the customer chose when accepting. */
  chosen: number | null;
  chosenExtras: string[];
};

export type QuoteMessage = { id: string; author: "customer" | "business"; body: string; createdAt: string };

export type Quote = QuoteListItem & {
  customerEmail: string | null;
  notes: string | null;
  validUntil: string | null;
  publicKey: string;
  subtotalMinor: number;
  taxMinor: number;
  contactId: string | null;
  leadId: string | null;
  sentAt: string | null;
  views: { count: number; first: string | null; last: string | null };
  respondedAt: string | null;
  /** The name the customer typed when accepting. */
  acceptedName: string | null;
  declineReason: string | null;
  /** Share asked for upfront, 1–99. */
  depositPercent: number | null;
  /** False until the deposits migration has run. */
  depositsReady: boolean;
  messages: QuoteMessage[];
  items: QuoteItem[];
  options: QuoteOptions;
};

const LIST_COLUMNS = "id, number, title, customer_name, status, total_minor, currency_code, created_at, status_changed_at, view_count, valid_until";

type ListRow = {
  id: string;
  number: number;
  title: string;
  customer_name: string;
  status: QuoteStatus;
  total_minor: number;
  currency_code: string;
  created_at: string;
  status_changed_at: string;
  view_count: number;
  valid_until: string | null;
};

function toListItem(r: ListRow): QuoteListItem {
  return {
    id: r.id,
    number: r.number,
    title: r.title,
    customerName: r.customer_name,
    status: r.status,
    totalMinor: r.total_minor,
    currencyCode: r.currency_code,
    createdAt: r.created_at,
    statusChangedAt: r.status_changed_at,
    viewCount: r.view_count,
    validUntil: r.valid_until,
  };
}

export type QuoteFilter = QuoteStatus | "all";

export function parseQuoteFilter(value: unknown): QuoteFilter {
  return QUOTE_STATUSES.find((s) => s === value) ?? "all";
}

export async function listQuotes(
  orgId: string,
  opts: { status?: QuoteFilter; leadId?: string; contactId?: string } = {},
): Promise<QuoteListItem[]> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  let query = supabase
    .from("quotes")
    .select(LIST_COLUMNS)
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (opts.status && opts.status !== "all") query = query.eq("status", opts.status);
  if (opts.leadId) query = query.eq("lead_id", opts.leadId);
  if (opts.contactId) query = query.eq("contact_id", opts.contactId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load quotes");
  return data.map(toListItem);
}

export async function countQuotesByStatus(orgId: string): Promise<Record<QuoteStatus, number>> {
  const supabase = await createClient();
  const results = await Promise.all(
    QUOTE_STATUSES.map((status) =>
      supabase.from("quotes").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", status),
    ),
  );
  const counts = {} as Record<QuoteStatus, number>;
  results.forEach((r, i) => {
    if (r.error) throw new Error("Could not count quotes");
    counts[QUOTE_STATUSES[i]] = r.count ?? 0;
  });
  return counts;
}

export async function getQuote(orgId: string, quoteId: string): Promise<Quote> {
  if (!z.uuid().safeParse(quoteId).success) notFound();
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const [{ data: q, error }, { data: items, error: itemsError }, answer, thread, deposit, opts, itemOpts] = await Promise.all([
    supabase
      .from("quotes")
      .select(
        `${LIST_COLUMNS}, customer_email, notes, valid_until, public_key, subtotal_minor, tax_minor, contact_id, lead_id, first_viewed_at, last_viewed_at, sent_at, responded_at`,
      )
      .eq("organization_id", orgId)
      .eq("id", quoteId)
      .maybeSingle(),
    supabase
      .from("quote_items")
      .select("id, position, description, quantity, unit_price_minor, tax_rate_bp, subtotal_minor, tax_minor")
      .eq("organization_id", orgId)
      .eq("quote_id", quoteId)
      .order("position")
      .order("created_at"),
    // Replies are read on their own, so the quote still opens if they can't be.
    supabase.from("quotes").select("accepted_name, decline_reason").eq("organization_id", orgId).eq("id", quoteId).maybeSingle(),
    supabase
      .from("quote_messages")
      .select("id, author, body, created_at")
      .eq("organization_id", orgId)
      .eq("quote_id", quoteId)
      .order("created_at")
      .limit(200),
    supabase.from("quotes").select("deposit_percent").eq("organization_id", orgId).eq("id", quoteId).maybeSingle(),
    // Options arrive with a later migration: read them on their own too.
    supabase
      .from("quotes")
      .select("package_names, recommended_package, chosen_package, chosen_extras")
      .eq("organization_id", orgId)
      .eq("id", quoteId)
      .maybeSingle(),
    supabase.from("quote_items").select("id, package, optional").eq("organization_id", orgId).eq("quote_id", quoteId),
  ]);
  const optionsReady = !opts.error && !itemOpts.error;
  const itemOption = new Map((itemOpts.data ?? []).map((i) => [i.id, i]));
  if (error || itemsError) throw new Error("Could not load quote");
  if (!q) notFound();
  return {
    ...toListItem(q),
    customerEmail: q.customer_email,
    notes: q.notes,
    validUntil: q.valid_until,
    publicKey: q.public_key,
    subtotalMinor: q.subtotal_minor,
    taxMinor: q.tax_minor,
    contactId: q.contact_id,
    leadId: q.lead_id,
    sentAt: q.sent_at,
    views: { count: q.view_count, first: q.first_viewed_at, last: q.last_viewed_at },
    respondedAt: q.responded_at,
    acceptedName: answer.data?.accepted_name ?? null,
    declineReason: answer.data?.decline_reason ?? null,
    depositPercent: deposit.data?.deposit_percent ?? null,
    depositsReady: !deposit.error,
    messages: (thread.data ?? []).map((m) => ({ id: m.id, author: m.author, body: m.body, createdAt: m.created_at })),
    items: items.map((i) => ({
      id: i.id,
      position: i.position,
      description: i.description,
      quantity: Number(i.quantity),
      unitPriceMinor: i.unit_price_minor,
      taxRateBp: i.tax_rate_bp,
      subtotalMinor: i.subtotal_minor ?? 0,
      taxMinor: i.tax_minor ?? 0,
      package: itemOption.get(i.id)?.package ?? null,
      optional: itemOption.get(i.id)?.optional ?? false,
    })),
    options: {
      ready: optionsReady,
      names: optionsReady ? (opts.data?.package_names ?? null) : null,
      recommended: optionsReady ? (opts.data?.recommended_package ?? null) : null,
      chosen: optionsReady ? (opts.data?.chosen_package ?? null) : null,
      chosenExtras: optionsReady ? (opts.data?.chosen_extras ?? []) : [],
    },
  };
}

export type QuoteSummary = {
  draftCount: number;
  openCount: number;
  openTotalMinor: number;
  wonMonthCount: number;
  wonMonthTotalMinor: number;
  currencyCode: string;
};

export async function getQuoteSummary(orgId: string): Promise<QuoteSummary> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("quote_summary", { p_organization_id: orgId });
  if (error) throw new Error("Could not load quote totals");
  const row = data[0];
  return {
    draftCount: row?.draft_count ?? 0,
    openCount: row?.open_count ?? 0,
    openTotalMinor: row?.open_total_minor ?? 0,
    wonMonthCount: row?.won_month_count ?? 0,
    wonMonthTotalMinor: row?.won_month_total_minor ?? 0,
    currencyCode: row?.currency_code ?? organization.currencyCode,
  };
}

// ---------------------------------------------------------------------------
// Public (customer-facing) quote
// ---------------------------------------------------------------------------
const publicQuoteSchema = z.object({
  organization_name: z.string(),
  business: publicBusinessSchema.optional(),
  number: z.number(),
  title: z.string(),
  customer_name: z.string(),
  notes: z.string().nullable(),
  valid_until: z.string().nullable(),
  currency_code: z.string(),
  status: z.enum(QUOTE_STATUSES),
  subtotal_minor: z.number(),
  tax_minor: z.number(),
  total_minor: z.number(),
  sent_at: z.string().nullable(),
  responded_at: z.string().nullable(),
  expired: z.boolean(),
  accepted_name: z.string().nullish().transform((v) => v ?? null),
  decline_reason: z.string().nullish().transform((v) => v ?? null),
  package_names: z.array(z.string()).min(2).max(3).nullish().transform((v) => v ?? null),
  recommended_package: z.number().int().nullish().transform((v) => v ?? null),
  chosen_package: z.number().int().nullish().transform((v) => v ?? null),
  chosen_extras: z.array(z.string()).nullish().transform((v) => v ?? []),
  messages: z
    .array(z.object({ author: z.enum(["customer", "business"]), body: z.string(), created_at: z.string() }))
    .optional()
    .transform((v) => v ?? []),
  items: z.array(
    z.object({
      description: z.string(),
      quantity: z.coerce.number(),
      unit_price_minor: z.number(),
      tax_rate_bp: z.number(),
      subtotal_minor: z.number(),
      id: z.string().optional(),
      tax_minor: z.number().nullish().transform((v) => v ?? null),
      package: z.number().int().nullish().transform((v) => v ?? null),
      optional: z.boolean().nullish().transform((v) => v ?? false),
    }),
  ),
});

export type PublicQuote = z.infer<typeof publicQuoteSchema>;

export async function getPublicQuote(key: string): Promise<PublicQuote | null> {
  if (!/^[0-9a-f]{32}$/.test(key)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_quote", { p_public_key: key });
  if (error || !data) return null;
  const parsed = publicQuoteSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export type MonthTotal = { month: string; label: string; totalMinor: number };

/** Accepted quote value per calendar month (organization time zone), oldest first. */
export async function wonByMonth(orgId: string, months = 6): Promise<MonthTotal[]> {
  const { organization } = await getOrganizationContext(orgId);
  const tz = organization.timezone;
  const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { year: "numeric", month: "2-digit", timeZone: tz });
  const now = new Date();
  const keys: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 15));
    keys.push({ month: monthKey(d), label: d.toLocaleDateString("en", { month: "short", timeZone: "UTC" }), totalMinor: 0 });
  }
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)).toISOString();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .select("total_minor, responded_at")
    .eq("organization_id", orgId)
    .eq("status", "accepted")
    .gte("responded_at", since)
    .limit(2000);
  if (error) throw new Error("Could not load monthly totals");
  for (const r of data) {
    if (!r.responded_at) continue;
    const k = keys.find((m) => m.month === monthKey(new Date(r.responded_at as string)));
    if (k) k.totalMinor += r.total_minor;
  }
  return keys;
}
