import type { BadgeTone } from "@/components/ui/badge";
import type { InvoiceStatus } from "@/lib/types";

export type InvoiceDisplayStatus = InvoiceStatus | "overdue";

export const INVOICE_STATUS_META: Record<InvoiceDisplayStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Unpaid", tone: "amber" },
  overdue: { label: "Overdue", tone: "red" },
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
