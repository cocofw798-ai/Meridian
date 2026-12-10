import type { PublicInvoice } from "@/modules/invoices/queries";
import { demoQuote } from "./quote-data";

export const DEMO_INVOICE_KEY = "fedcba9876543210fedcba9876543210";

/**
 * An example invoice (the demo quote, invoiced) for local previews. The
 * IBAN passes the checksum but its bank code ("DEMO") belongs to no bank,
 * so a scan can never send money anywhere.
 */
export function demoInvoice(now = Date.now()): PublicInvoice {
  const q = demoQuote(now);
  return {
    organization_name: q.organization_name,
    business: q.business,
    payment_details: "Bank transfer to:\nKoster Tiling\nIBAN NL93 DEMO 0123 4567 89",
    number: 7,
    title: q.title,
    customer_name: q.customer_name,
    customer_address: "Canal Street 12\n1015 AB Amsterdam",
    notes: null,
    issue_date: new Date(now).toISOString().slice(0, 10),
    due_date: new Date(now + 14 * 86_400_000).toISOString().slice(0, 10),
    currency_code: q.currency_code,
    status: "sent",
    subtotal_minor: q.subtotal_minor,
    tax_minor: q.tax_minor,
    total_minor: q.total_minor,
    paid_at: null,
    overdue: false,
    items: q.items,
  };
}
