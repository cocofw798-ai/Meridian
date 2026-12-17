import type { InvoiceStatus, QuoteStatus } from "@/lib/types";
import type { Contact } from "./queries";

/** The few invoice fields the customer list needs. */
export type MoneyInvoice = {
  contactId: string | null;
  status: InvoiceStatus;
  totalMinor: number;
  paidMinor: number;
  creditedMinor: number;
  creditFor: string | null;
  dueDate: string | null;
  createdAt: string;
};

export type MoneyQuote = { contactId: string | null; status: QuoteStatus; totalMinor: number; createdAt: string };

export type CustomerFilter = "all" | "owes" | "quoted" | "repeat" | "new";

export function parseCustomerFilter(value: unknown): CustomerFilter {
  return value === "owes" || value === "quoted" || value === "repeat" || value === "new" ? value : "all";
}

export type CustomerRow = Contact & {
  /** Money received from them, all time. */
  paidMinor: number;
  /** Still to be paid on sent invoices. */
  owedMinor: number;
  /** Part of owedMinor that is past its due date. */
  overdueMinor: number;
  /** Quotes sent and not answered yet. */
  openQuotesMinor: number;
  openQuotes: number;
  /** Invoices sent or paid (not drafts, void or credit notes). */
  invoiceCount: number;
  /** Newest quote or invoice, or when they were added. */
  lastActivity: string;
};

export type CustomerSummary = {
  total: number;
  paidMinor: number;
  owesCount: number;
  owedMinor: number;
  overdueMinor: number;
  quotedCount: number;
  openQuotesMinor: number;
  repeatCount: number;
  newCount: number;
  /** Customers added on or after this moment count as new. */
  newSince: string;
  /** The biggest customers by money received, for the bar. */
  top: Array<{ id: string; name: string; paidMinor: number }>;
};

const NEW_DAYS = 30;

/**
 * Adds up each customer's quotes and invoices. Credit notes, drafts and void
 * invoices count for nothing; a sent invoice counts what's been paid so far.
 */
export function buildCustomerList(
  contacts: Contact[],
  invoices: MoneyInvoice[],
  quotes: MoneyQuote[],
  today: string,
  filter: CustomerFilter,
): { rows: CustomerRow[]; summary: CustomerSummary } {
  const by = new Map<string, CustomerRow>(
    contacts.map((c) => [
      c.id,
      { ...c, paidMinor: 0, owedMinor: 0, overdueMinor: 0, openQuotesMinor: 0, openQuotes: 0, invoiceCount: 0, lastActivity: c.createdAt },
    ]),
  );

  for (const inv of invoices) {
    const row = inv.contactId ? by.get(inv.contactId) : undefined;
    if (!row || inv.creditFor !== null) continue;
    if (inv.createdAt > row.lastActivity) row.lastActivity = inv.createdAt;
    if (inv.status === "paid") {
      row.paidMinor += Math.max(0, inv.totalMinor - inv.creditedMinor);
      row.invoiceCount++;
    } else if (inv.status === "sent") {
      const left = Math.max(0, inv.totalMinor - inv.paidMinor - inv.creditedMinor);
      row.paidMinor += inv.paidMinor;
      row.owedMinor += left;
      if (inv.dueDate !== null && inv.dueDate < today) row.overdueMinor += left;
      row.invoiceCount++;
    }
  }

  for (const q of quotes) {
    const row = q.contactId ? by.get(q.contactId) : undefined;
    if (!row) continue;
    if (q.createdAt > row.lastActivity) row.lastActivity = q.createdAt;
    if (q.status === "sent") {
      row.openQuotes++;
      row.openQuotesMinor += q.totalMinor;
    }
  }

  const all = [...by.values()];
  const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - NEW_DAYS * 86_400_000).toISOString();
  const isNew = (r: CustomerRow) => r.createdAt >= cutoff;
  const owes = all.filter((r) => r.owedMinor > 0);
  const quoted = all.filter((r) => r.openQuotes > 0);
  const repeat = all.filter((r) => r.invoiceCount >= 2);

  const rows =
    filter === "owes"
      ? [...owes].sort((a, b) => b.overdueMinor - a.overdueMinor || b.owedMinor - a.owedMinor)
      : filter === "quoted"
        ? [...quoted].sort((a, b) => b.openQuotesMinor - a.openQuotesMinor)
        : filter === "repeat"
          ? [...repeat].sort((a, b) => b.paidMinor - a.paidMinor)
          : filter === "new"
            ? all.filter(isNew).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            : all;

  return {
    rows,
    summary: {
      total: all.length,
      paidMinor: all.reduce((a, r) => a + r.paidMinor, 0),
      owesCount: owes.length,
      owedMinor: owes.reduce((a, r) => a + r.owedMinor, 0),
      overdueMinor: owes.reduce((a, r) => a + r.overdueMinor, 0),
      quotedCount: quoted.length,
      openQuotesMinor: quoted.reduce((a, r) => a + r.openQuotesMinor, 0),
      repeatCount: repeat.length,
      newCount: all.filter(isNew).length,
      newSince: cutoff,
      top: all
        .filter((r) => r.paidMinor > 0)
        .sort((a, b) => b.paidMinor - a.paidMinor)
        .slice(0, 3)
        .map((r) => ({ id: r.id, name: r.name, paidMinor: r.paidMinor })),
    },
  };
}
