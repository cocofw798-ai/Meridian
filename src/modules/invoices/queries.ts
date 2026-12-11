import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { InvoiceStatus } from "@/lib/types";
import { publicBusinessSchema } from "@/modules/organizations/schema";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { INVOICE_STATUSES } from "./schema";
import { todayIn } from "./status";

export type InvoiceListItem = {
  id: string;
  number: number | null;
  title: string;
  customerName: string;
  status: InvoiceStatus;
  totalMinor: number;
  currencyCode: string;
  dueDate: string | null;
  createdAt: string;
  /** Recorded payments so far (0 before the payments migration). */
  paidMinor: number;
};

export type InvoicePayment = {
  id: string;
  amountMinor: number;
  paidOn: string;
  method: "bank" | "cash" | "card" | "other" | null;
  note: string | null;
};

export type Invoice = InvoiceListItem & {
  /** Share asked for upfront, 1–99. */
  depositPercent: number | null;
  /** False until the payments migration has run. */
  paymentsReady: boolean;
  payments: InvoicePayment[];
  customerEmail: string | null;
  customerAddress: string | null;
  notes: string | null;
  issueDate: string | null;
  publicKey: string;
  subtotalMinor: number;
  taxMinor: number;
  quoteId: string | null;
  contactId: string | null;
  sentAt: string | null;
  views: { count: number; first: string | null; last: string | null };
  paidAt: string | null;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceMinor: number;
    taxRateBp: number;
    subtotalMinor: number;
  }>;
};

const LIST_COLUMNS = "id, number, title, customer_name, status, total_minor, currency_code, due_date, created_at";

type ListRow = {
  id: string;
  number: number | null;
  title: string;
  customer_name: string;
  status: InvoiceStatus;
  total_minor: number;
  currency_code: string;
  due_date: string | null;
  created_at: string;
  paid_minor?: number;
};

/** Postgres "column does not exist": the newer migration hasn't run yet. */
const MISSING_COLUMN = "42703";

function toListItem(r: ListRow): InvoiceListItem {
  return {
    id: r.id,
    number: r.number,
    title: r.title,
    customerName: r.customer_name,
    status: r.status,
    totalMinor: r.total_minor,
    currencyCode: r.currency_code,
    dueDate: r.due_date,
    createdAt: r.created_at,
    paidMinor: r.paid_minor ?? 0,
  };
}

export type InvoiceFilter = InvoiceStatus | "overdue" | "all";

export function parseInvoiceFilter(value: unknown): InvoiceFilter {
  if (value === "overdue") return "overdue";
  return INVOICE_STATUSES.find((s) => s === value) ?? "all";
}

export async function listInvoices(
  orgId: string,
  opts: { status?: InvoiceFilter; contactId?: string; quoteId?: string } = {},
): Promise<InvoiceListItem[]> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const run = (columns: string) => {
    let query = supabase
      .from("invoices")
      .select(columns)
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (opts.status === "overdue") query = query.eq("status", "sent").lt("due_date", todayIn(organization.timezone));
    else if (opts.status && opts.status !== "all") query = query.eq("status", opts.status);
    if (opts.contactId) query = query.eq("contact_id", opts.contactId);
    if (opts.quoteId) query = query.eq("quote_id", opts.quoteId);
    return query;
  };
  let { data, error } = await run(`${LIST_COLUMNS}, paid_minor`);
  if (error?.code === MISSING_COLUMN) ({ data, error } = await run(LIST_COLUMNS));
  if (error || !data) throw new Error("Could not load invoices");
  return (data as unknown as ListRow[]).map(toListItem);
}

export async function getInvoice(orgId: string, invoiceId: string): Promise<Invoice> {
  if (!z.uuid().safeParse(invoiceId).success) notFound();
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const DETAIL = `${LIST_COLUMNS}, customer_email, customer_address, notes, issue_date, public_key, subtotal_minor, tax_minor, quote_id, contact_id, view_count, first_viewed_at, last_viewed_at, sent_at, paid_at`;
  const loadInvoice = async () => {
    const withPayments = await supabase
      .from("invoices")
      .select(`${DETAIL}, paid_minor, deposit_percent`)
      .eq("organization_id", orgId)
      .eq("id", invoiceId)
      .maybeSingle();
    if (withPayments.error?.code !== MISSING_COLUMN) return { ...withPayments, paymentsReady: true };
    const older = await supabase.from("invoices").select(DETAIL).eq("organization_id", orgId).eq("id", invoiceId).maybeSingle();
    return { ...older, paymentsReady: false };
  };
  const [{ data: rawInv, error, paymentsReady }, { data: items, error: itemsError }, payments] = await Promise.all([
    loadInvoice(),
    supabase
      .from("invoice_items")
      .select("id, description, quantity, unit_price_minor, tax_rate_bp, subtotal_minor")
      .eq("organization_id", orgId)
      .eq("invoice_id", invoiceId)
      .order("position")
      .order("created_at"),
    supabase
      .from("invoice_payments")
      .select("id, amount_minor, paid_on, method, note")
      .eq("organization_id", orgId)
      .eq("invoice_id", invoiceId)
      .order("paid_on")
      .order("created_at"),
  ]);
  if (error || itemsError) throw new Error("Could not load invoice");
  if (!rawInv) notFound();
  const inv = rawInv as unknown as ListRow & {
    customer_email: string | null;
    customer_address: string | null;
    notes: string | null;
    issue_date: string | null;
    public_key: string;
    subtotal_minor: number;
    tax_minor: number;
    quote_id: string | null;
    contact_id: string | null;
    view_count: number;
    first_viewed_at: string | null;
    last_viewed_at: string | null;
    sent_at: string | null;
    paid_at: string | null;
    deposit_percent?: number | null;
  };
  return {
    ...toListItem(inv),
    depositPercent: inv.deposit_percent ?? null,
    paymentsReady: paymentsReady && !payments.error,
    payments: (payments.data ?? []).map((p) => ({
      id: p.id,
      amountMinor: Number(p.amount_minor),
      paidOn: p.paid_on,
      method: p.method as InvoicePayment["method"],
      note: p.note,
    })),
    customerEmail: inv.customer_email,
    customerAddress: inv.customer_address,
    notes: inv.notes,
    issueDate: inv.issue_date,
    publicKey: inv.public_key,
    subtotalMinor: inv.subtotal_minor,
    taxMinor: inv.tax_minor,
    quoteId: inv.quote_id,
    contactId: inv.contact_id,
    sentAt: inv.sent_at,
    views: { count: inv.view_count, first: inv.first_viewed_at, last: inv.last_viewed_at },
    paidAt: inv.paid_at,
    items: items.map((i) => ({
      id: i.id,
      description: i.description,
      quantity: Number(i.quantity),
      unitPriceMinor: i.unit_price_minor,
      taxRateBp: i.tax_rate_bp,
      subtotalMinor: i.subtotal_minor ?? 0,
    })),
  };
}

export type InvoiceSummary = {
  draftCount: number;
  unpaidCount: number;
  unpaidTotalMinor: number;
  overdueCount: number;
  overdueTotalMinor: number;
  paidMonthCount: number;
  paidMonthTotalMinor: number;
  currencyCode: string;
};

export async function getInvoiceSummary(orgId: string): Promise<InvoiceSummary> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invoice_summary", { p_organization_id: orgId });
  if (error) throw new Error("Could not load invoice totals");
  const r = data[0];
  return {
    draftCount: r?.draft_count ?? 0,
    unpaidCount: r?.unpaid_count ?? 0,
    unpaidTotalMinor: r?.unpaid_total_minor ?? 0,
    overdueCount: r?.overdue_count ?? 0,
    overdueTotalMinor: r?.overdue_total_minor ?? 0,
    paidMonthCount: r?.paid_month_count ?? 0,
    paidMonthTotalMinor: r?.paid_month_total_minor ?? 0,
    currencyCode: r?.currency_code ?? organization.currencyCode,
  };
}

const publicInvoiceSchema = z.object({
  organization_name: z.string(),
  business: publicBusinessSchema.optional(),
  payment_details: z.string().nullable(),
  number: z.number(),
  title: z.string(),
  customer_name: z.string(),
  customer_address: z.string().nullable().optional(),
  notes: z.string().nullable(),
  issue_date: z.string().nullable(),
  due_date: z.string().nullable(),
  currency_code: z.string(),
  status: z.enum(INVOICE_STATUSES),
  subtotal_minor: z.number(),
  tax_minor: z.number(),
  total_minor: z.number(),
  paid_at: z.string().nullable(),
  overdue: z.boolean().nullable(),
  items: z.array(
    z.object({
      description: z.string(),
      quantity: z.coerce.number(),
      unit_price_minor: z.number(),
      tax_rate_bp: z.number(),
      subtotal_minor: z.number(),
    }),
  ),
});

export type PublicInvoice = z.infer<typeof publicInvoiceSchema>;

export async function getPublicInvoice(key: string): Promise<PublicInvoice | null> {
  if (!/^[0-9a-f]{32}$/.test(key)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_invoice", { p_public_key: key });
  if (error || !data) return null;
  const parsed = publicInvoiceSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

const publicBalanceSchema = z.object({
  deposit_percent: z.number().nullable(),
  paid_minor: z.coerce.number(),
  payments: z.array(z.object({ paid_on: z.string(), amount_minor: z.coerce.number() })),
});

/** What the customer has paid so far, and the deposit asked for. */
export type PublicBalance = z.infer<typeof publicBalanceSchema>;

/** For the customer's quote and invoice pages. Null before the payments migration. */
export async function getPublicBalance(key: string): Promise<PublicBalance | null> {
  if (!/^[0-9a-f]{32}$/.test(key)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_balance", { p_public_key: key });
  if (error || !data) return null;
  const parsed = publicBalanceSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export type InvoiceSchedule = { everyMonths: number; startDate: string; nextDate: string; lastInvoiceId: string | null };

/** Pro: the repeat schedule for an invoice. Unavailable until the plans migration has run. */
export async function getInvoiceSchedule(orgId: string, invoiceId: string): Promise<{ available: boolean; schedule: InvoiceSchedule | null }> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoice_schedules")
    .select("every_months, start_date, next_date, last_invoice_id")
    .eq("organization_id", orgId)
    .eq("invoice_id", invoiceId)
    .maybeSingle();
  if (error) return { available: false, schedule: null };
  return {
    available: true,
    schedule: data ? { everyMonths: data.every_months, startDate: data.start_date, nextDate: data.next_date, lastInvoiceId: data.last_invoice_id } : null,
  };
}

/** Makes the repeat copies that are due (Pro). Quietly does nothing otherwise. */
export async function runInvoiceSchedules(orgId: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("run_invoice_schedules", { p_organization_id: orgId });
  if (error) return 0;
  return data ?? 0;
}
