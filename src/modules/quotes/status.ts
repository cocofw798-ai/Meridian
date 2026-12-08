import type { BadgeTone } from "@/components/ui/badge";
import type { QuoteStatus } from "@/lib/types";

export const QUOTE_STATUS_META: Record<QuoteStatus, { label: string; tone: BadgeTone; hint: string }> = {
  draft: { label: "Draft", tone: "neutral", hint: "Only your team can see it" },
  sent: { label: "Sent", tone: "amber", hint: "Waiting for the customer" },
  accepted: { label: "Accepted", tone: "green", hint: "The customer said yes" },
  declined: { label: "Declined", tone: "red", hint: "The customer said no" },
};

export function quoteNumber(n: number): string {
  return `Q-${String(n).padStart(4, "0")}`;
}
