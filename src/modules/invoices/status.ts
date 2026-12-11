import type { BadgeTone } from "@/components/ui/badge";
import type { InvoiceStatus } from "@/lib/types";

export type InvoiceDisplayStatus = InvoiceStatus | "overdue" | "partial";

export const INVOICE_STATUS_META: Record<InvoiceDisplayStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Unpaid", tone: "amber" },
  overdue: { label: "Overdue", tone: "red" },
  partial: { label: "Part paid", tone: "sky" },
  paid: { label: "Paid", tone: "green" },
  void: { label: "Void", tone: "neutral" },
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

/** For badges: like displayStatus, plus "Part paid" for an unpaid invoice with payments. */
export function badgeStatus(status: InvoiceStatus, dueDate: string | null, timeZone: string, paidMinor = 0): InvoiceDisplayStatus {
  const shown = displayStatus(status, dueDate, timeZone);
  return shown === "sent" && paidMinor > 0 ? "partial" : shown;
}

/** The deposit asked for upfront, in minor units (0 without one). */
export function depositMinor(totalMinor: number, depositPercent: number | null): number {
  return depositPercent ? Math.round((totalMinor * depositPercent) / 100) : 0;
}

/**
 * What the customer should pay now: the rest of the deposit while it isn't
 * covered, otherwise whatever is still owed. Zero unless the invoice is sent.
 */
export function amountDueNow(inv: { status: InvoiceStatus; totalMinor: number; paidMinor: number; depositPercent: number | null }): {
  amountMinor: number;
  isDeposit: boolean;
} {
  if (inv.status !== "sent") return { amountMinor: 0, isDeposit: false };
  const deposit = depositMinor(inv.totalMinor, inv.depositPercent);
  if (deposit > 0 && inv.paidMinor < deposit) return { amountMinor: deposit - inv.paidMinor, isDeposit: true };
  return { amountMinor: Math.max(0, inv.totalMinor - inv.paidMinor), isDeposit: false };
}
