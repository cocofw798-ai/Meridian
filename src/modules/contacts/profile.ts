import type { InvoiceStatus, QuoteStatus } from "@/lib/types";
import type { JobStatusKey as JobStatus } from "@/modules/jobs/status";

/** The few fields of a customer's documents the profile needs. */
export type ProfileInvoice = {
  id: string;
  number: number | null;
  title: string;
  status: InvoiceStatus;
  totalMinor: number;
  paidMinor: number;
  creditedMinor: number;
  creditFor: string | null;
  dueDate: string | null;
  createdAt: string;
};
export type ProfileQuote = { id: string; number: number; title: string; status: QuoteStatus; totalMinor: number; createdAt: string; statusChangedAt: string; viewCount: number };
export type ProfileJob = { id: string; title: string; status: JobStatus; startsAt: string | null; createdAt: string };

export type ChaseTarget =
  | { kind: "invoice"; id: string; number: number | null; title: string; amountMinor: number; overdueSince: string | null }
  | { kind: "quote"; id: string; number: number; title: string; amountMinor: number; sentAt: string };

export type TimelineItem = {
  key: string;
  kind: "quote" | "invoice" | "credit" | "job";
  id: string;
  title: string;
  /** QT-0012, INV-0004 or null for jobs. */
  number: number | null;
  status: string;
  amountMinor: number | null;
  at: string;
};

export type CustomerProfile = {
  /** Money received, credit notes taken off. */
  paidMinor: number;
  /** Still to be paid on sent invoices. */
  owedMinor: number;
  overdueMinor: number;
  overdueCount: number;
  /** Sent quotes without an answer yet. */
  openQuotesMinor: number;
  openQuotes: number;
  /** Accepted quotes, all time. */
  wonMinor: number;
  /** Quotes answered yes, out of all answered. */
  winRate: number | null;
  /** Invoices paid in full. */
  invoiceCount: number;
  averageInvoiceMinor: number | null;
  /** The one thing most worth asking about, if any. */
  chase: ChaseTarget | null;
  timeline: TimelineItem[];
};

const DAY_MS = 86_400_000;
/** Give a quote this long before suggesting a nudge. */
const QUOTE_WAIT_DAYS = 2;

/**
 * Everything one customer has with the business, added up. Drafts and void
 * invoices count for nothing; a credit note lowers what they paid.
 */
export function buildCustomerProfile(
  invoices: ProfileInvoice[],
  quotes: ProfileQuote[],
  jobs: ProfileJob[],
  today: string,
  nowMs: number,
): CustomerProfile {
  let paid = 0, owed = 0, overdue = 0, overdueCount = 0, invoiceCount = 0, invoiced = 0;
  let oldestOverdue: ProfileInvoice | null = null;

  for (const inv of invoices) {
    if (inv.creditFor !== null) continue;
    if (inv.status === "paid") {
      paid += inv.totalMinor - inv.creditedMinor;
      invoiceCount++;
      invoiced += inv.totalMinor - inv.creditedMinor;
    } else if (inv.status === "sent") {
      const rest = Math.max(0, inv.totalMinor - inv.creditedMinor - inv.paidMinor);
      paid += inv.paidMinor;
      owed += rest;
      if (rest > 0) {
        if (inv.dueDate && inv.dueDate < today) {
          overdue += rest;
          overdueCount++;
          if (!oldestOverdue || (inv.dueDate < (oldestOverdue.dueDate ?? ""))) oldestOverdue = inv;
        }
      }
    }
  }

  let openQuotesMinor = 0, openQuotes = 0, won = 0, wonCount = 0, answered = 0;
  let waitingQuote: ProfileQuote | null = null;
  for (const q of quotes) {
    if (q.status === "sent") {
      openQuotesMinor += q.totalMinor;
      openQuotes++;
      const waited = (nowMs - Date.parse(q.statusChangedAt)) / DAY_MS;
      if (waited >= QUOTE_WAIT_DAYS && (!waitingQuote || q.totalMinor > waitingQuote.totalMinor)) waitingQuote = q;
    } else if (q.status === "accepted") {
      won += q.totalMinor;
      wonCount++;
      answered++;
    } else if (q.status === "declined") answered++;
  }

  const rest = (inv: ProfileInvoice) => Math.max(0, inv.totalMinor - inv.creditedMinor - inv.paidMinor);
  const chase: ChaseTarget | null = oldestOverdue
    ? { kind: "invoice", id: oldestOverdue.id, number: oldestOverdue.number, title: oldestOverdue.title, amountMinor: rest(oldestOverdue), overdueSince: oldestOverdue.dueDate }
    : waitingQuote
      ? { kind: "quote", id: waitingQuote.id, number: waitingQuote.number, title: waitingQuote.title, amountMinor: waitingQuote.totalMinor, sentAt: waitingQuote.statusChangedAt }
      : null;

  const timeline: TimelineItem[] = [
    ...quotes.map((q) => ({
      key: `q${q.id}`,
      kind: "quote" as const,
      id: q.id,
      title: q.title,
      number: q.number,
      status: q.status,
      amountMinor: q.totalMinor,
      at: q.status === "draft" ? q.createdAt : q.statusChangedAt,
    })),
    ...invoices.map((i) => ({
      key: `i${i.id}`,
      kind: i.creditFor !== null ? ("credit" as const) : ("invoice" as const),
      id: i.id,
      title: i.title,
      number: i.number,
      status: i.status === "sent" && i.dueDate && i.dueDate < today ? "overdue" : i.status,
      amountMinor: i.totalMinor,
      at: i.createdAt,
    })),
    ...jobs.map((j) => ({
      key: `j${j.id}`,
      kind: "job" as const,
      id: j.id,
      title: j.title,
      number: null,
      status: j.status,
      amountMinor: null,
      at: j.startsAt ?? j.createdAt,
    })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  return {
    paidMinor: paid,
    owedMinor: owed,
    overdueMinor: overdue,
    overdueCount,
    openQuotesMinor,
    openQuotes,
    wonMinor: won,
    winRate: answered ? wonCount / answered : null,
    invoiceCount,
    averageInvoiceMinor: invoiceCount ? Math.round(invoiced / invoiceCount) : null,
    chase,
    timeline,
  };
}
