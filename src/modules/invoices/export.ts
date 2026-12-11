import "server-only";
import { csvCell } from "@/lib/csv";
import { minorToInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { invoiceNumber } from "./status";

const PAGE = 1000;

function dateIn(iso: string | null, timeZone: string): string {
  return iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone }) : "";
}

const STATUS_LABEL: Record<string, string> = { sent: "Unpaid", paid: "Paid", void: "Void", issued: "Issued" };

/**
 * Every issued invoice (drafts have no number yet), oldest number first,
 * with net and tax per tax rate for the VAT return. Void invoices keep
 * their row so numbering has no gaps, with zero amounts so sums stay right.
 * Credit notes are in the same series, with negative amounts, so sums give
 * what was really invoiced.
 * Row-level security limits this to the caller's own organization.
 */
export async function invoicesCsv(orgId: string, timeZone: string, year: number | null): Promise<string> {
  const supabase = await createClient();
  type Row = {
    number: number | null;
    status: string;
    issue_date: string | null;
    due_date: string | null;
    paid_at: string | null;
    customer_name: string;
    customer_email: string | null;
    title: string;
    currency_code: string;
    subtotal_minor: number;
    tax_minor: number;
    total_minor: number;
    paid_minor?: number;
    credit_for?: string | null;
    credited_minor?: number;
    invoice_items: { subtotal_minor: number; tax_minor: number; tax_rate_bp: number }[];
  };
  const rows: Row[] = [];
  const COLUMNS =
    "number, status, issue_date, due_date, paid_at, customer_name, customer_email, title, currency_code, subtotal_minor, tax_minor, total_minor, invoice_items(subtotal_minor, tax_minor, tax_rate_bp)";
  // Payments and credit notes arrive with later migrations: until they have
  // run, leave them out instead of failing.
  const tiers: Array<{ extra: string; statuses: Array<"sent" | "paid" | "void" | "issued"> }> = [
    { extra: ", paid_minor, credited_minor, credit_for", statuses: ["sent", "paid", "void", "issued"] },
    { extra: ", paid_minor", statuses: ["sent", "paid", "void"] },
    { extra: "", statuses: ["sent", "paid", "void"] },
  ];
  let tier = 0;

  for (let from = 0; ; from += PAGE) {
    const page = (t: (typeof tiers)[number]) => {
      let query = supabase
        .from("invoices")
        .select(COLUMNS + t.extra)
        .eq("organization_id", orgId)
        .in("status", t.statuses)
        .not("number", "is", null);
      if (year !== null) query = query.gte("issue_date", `${year}-01-01`).lte("issue_date", `${year}-12-31`);
      return query.order("number", { ascending: true }).range(from, from + PAGE - 1);
    };
    let { data, error } = await page(tiers[tier]);
    while (error?.code === "42703" && tier < tiers.length - 1) {
      tier += 1;
      ({ data, error } = await page(tiers[tier]));
    }
    if (error || !data) throw new Error("Could not load invoices");
    rows.push(...(data as unknown as Row[]));
    if (data.length < PAGE) break;
  }
  const numberById = new Map<string, number | null>();
  if (rows.some((r) => r.credit_for)) {
    const ids = [...new Set(rows.flatMap((r) => (r.credit_for ? [r.credit_for] : [])))];
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await supabase.from("invoices").select("id, number").eq("organization_id", orgId).in("id", ids.slice(i, i + 200));
      for (const r of data ?? []) numberById.set(r.id, r.number);
    }
  }

  const rates = [...new Set(rows.flatMap((r) => (r.status === "void" ? [] : r.invoice_items.map((i) => i.tax_rate_bp))))].sort((a, b) => b - a);
  const rateLabel = (bp: number) => `${bp / 100}%`;

  const header = [
    "Invoice",
    "Type",
    "Corrects",
    "Status",
    "Issue date",
    "Due date",
    "Paid date",
    "Customer",
    "Customer email",
    "Description",
    "Currency",
    "Net",
    "Tax",
    "Total",
    "Received",
    ...rates.flatMap((bp) => [`Net ${rateLabel(bp)}`, `Tax ${rateLabel(bp)}`]),
  ];

  const lines = rows.map((r) => {
    const voided = r.status === "void";
    const credit = Boolean(r.credit_for);
    // Credit notes count against what was invoiced.
    const money = (minor: number) => (voided || minor === 0 ? minorToInput(0, r.currency_code) : `${credit ? "-" : ""}${minorToInput(minor, r.currency_code)}`);
    const perRate = rates.flatMap((bp) => {
      const items = r.invoice_items.filter((i) => i.tax_rate_bp === bp);
      return [
        money(items.reduce((n, i) => n + i.subtotal_minor, 0)),
        money(items.reduce((n, i) => n + i.tax_minor, 0)),
      ];
    });
    return [
      invoiceNumber(r.number),
      credit ? "Credit note" : "Invoice",
      r.credit_for ? invoiceNumber(numberById.get(r.credit_for) ?? null) : "",
      STATUS_LABEL[r.status] ?? r.status,
      r.issue_date ?? "",
      r.due_date ?? "",
      dateIn(r.paid_at, timeZone),
      r.customer_name,
      r.customer_email,
      r.title,
      r.currency_code,
      money(r.subtotal_minor),
      money(r.tax_minor),
      money(r.total_minor),
      // Money received: a paid invoice's total less what was credited.
      credit ? money(0) : money(r.status === "paid" ? Math.max(0, r.total_minor - (r.credited_minor ?? 0)) : (r.paid_minor ?? 0)),
      ...perRate,
    ]
      .map(csvCell)
      .join(",");
  });

  // The byte order mark makes Excel read accents (é, ü) correctly.
  return "﻿" + [header.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}
