import "server-only";
import { csvCell } from "@/lib/csv";
import { minorToInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { QUOTE_STATUS_META, quoteNumber } from "./status";

const PAGE = 1000;

function dateIn(iso: string | null, timeZone: string): string {
  return iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone }) : "";
}

/**
 * Every quote, oldest number first: what was asked, when, and how the
 * customer answered. Row-level security limits this to the caller's own
 * organization.
 */
export async function quotesCsv(orgId: string, timeZone: string): Promise<string> {
  const supabase = await createClient();
  type Row = {
    number: number;
    status: keyof typeof QUOTE_STATUS_META;
    created_at: string;
    sent_at: string | null;
    valid_until: string | null;
    responded_at: string | null;
    customer_name: string;
    customer_email: string | null;
    title: string;
    currency_code: string;
    subtotal_minor: number;
    tax_minor: number;
    total_minor: number;
    view_count: number;
    accepted_name: string | null;
    decline_reason: string | null;
  };
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("quotes")
      .select(
        "number, status, created_at, sent_at, valid_until, responded_at, customer_name, customer_email, title, currency_code, subtotal_minor, tax_minor, total_minor, view_count, accepted_name, decline_reason",
      )
      .eq("organization_id", orgId)
      .order("number", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Could not load quotes");
    rows.push(...(data as Row[]));
    if (data.length < PAGE) break;
  }

  const header = [
    "Quote",
    "Status",
    "Created",
    "Sent",
    "Valid until",
    "Answered",
    "Customer",
    "Customer email",
    "Description",
    "Currency",
    "Net",
    "Tax",
    "Total",
    "Times opened",
    "Signed by",
    "Reason for declining",
  ];
  const lines = rows.map((r) =>
    [
      quoteNumber(r.number),
      QUOTE_STATUS_META[r.status]?.label ?? r.status,
      dateIn(r.created_at, timeZone),
      dateIn(r.sent_at, timeZone),
      r.valid_until ?? "",
      dateIn(r.responded_at, timeZone),
      r.customer_name,
      r.customer_email,
      r.title,
      r.currency_code,
      minorToInput(r.subtotal_minor, r.currency_code),
      minorToInput(r.tax_minor, r.currency_code),
      minorToInput(r.total_minor, r.currency_code),
      String(r.view_count),
      r.accepted_name,
      r.decline_reason,
    ]
      .map(csvCell)
      .join(","),
  );

  // The byte order mark makes Excel read accents (é, ü) correctly.
  return "﻿" + [header.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}
