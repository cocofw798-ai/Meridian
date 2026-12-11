import type { BadgeTone } from "@/components/ui/badge";
import type { InvoiceStatus } from "@/lib/types";

export type InvoiceDisplayStatus = InvoiceStatus | "overdue" | "partial" | "credited";

export const INVOICE_STATUS_META: Record<InvoiceDisplayStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Unpaid", tone: "amber" },
  overdue: { label: "Overdue", tone: "red" },
  partial: { label: "Part paid", tone: "sky" },
  paid: { label: "Paid", tone: "green" },
  void: { label: "Void", tone: "neutral" },
  issued: { label: "Credit note", tone: "violet" },
  credited: { label: "Credited", tone: "neutral" },
};

export function invoiceNumber(n: number | null): string {
  return n === null ? "Draft" : `INV-${String(n).padStart(4, "0")}`;
}

/** Today's date (YYYY-MM-DD) in a timezone. */
export function todayIn(timeZone: string): string {
  return new Date().toLocaleDateString("en-CA", { timeZone });
}

export function displayStatus(status: InvoiceStatus, dueDate: string | null, timeZone: string): InvoiceDisplayStatus {
  return status === "sent" && dueDate !== null && dueDate < todayIn(timeZone) ? "overdue" : status;
}

type Amounts = { status: InvoiceStatus; dueDate: string | null; totalMinor: number; paidMinor: number; creditedMinor: number };

/**
 * For badges: like displayStatus, plus "Part paid" for an unpaid invoice with
 * payments or credit, and "Credited" for one settled by credit notes alone.
 */
export function badgeStatus(inv: Amounts, timeZone: string): InvoiceDisplayStatus {
  const shown = displayStatus(inv.status, inv.dueDate, timeZone);
  if (shown === "sent" && inv.paidMinor + inv.creditedMinor > 0) return "partial";
  if (shown === "paid" && inv.paidMinor === 0 && inv.creditedMinor > 0 && inv.creditedMinor >= inv.totalMinor) return "credited";
  return shown;
}

/** What is still owed on a sent invoice: the total less payments and credit notes. */
export function balanceMinor(inv: { totalMinor: number; paidMinor: number; creditedMinor?: number }): number {
  return Math.max(0, inv.totalMinor - inv.paidMinor - (inv.creditedMinor ?? 0));
}

/** The deposit asked for upfront, in minor units (0 without one). */
export function depositMinor(totalMinor: number, depositPercent: number | null): number {
  return depositPercent ? Math.round((totalMinor * depositPercent) / 100) : 0;
}

/**
 * What the customer should pay now: the rest of the deposit while it isn't
 * covered, otherwise whatever is still owed. Zero unless the invoice is sent.
 */
export function amountDueNow(inv: {
  status: InvoiceStatus;
  totalMinor: number;
  paidMinor: number;
  creditedMinor?: number;
  depositPercent: number | null;
}): {
  amountMinor: number;
  isDeposit: boolean;
} {
  if (inv.status !== "sent") return { amountMinor: 0, isDeposit: false };
  const left = balanceMinor(inv);
  const deposit = depositMinor(inv.totalMinor, inv.depositPercent);
  if (deposit > 0 && inv.paidMinor < deposit && deposit - inv.paidMinor < left) {
    return { amountMinor: deposit - inv.paidMinor, isDeposit: true };
  }
  return { amountMinor: left, isDeposit: false };
}
