import type { BadgeTone } from "@/components/ui/badge";
import type { LeadStatus } from "@/lib/types";

export const STATUS_META: Record<LeadStatus, { label: string; tone: BadgeTone; hint: string }> = {
  new: { label: "New", tone: "sky", hint: "Not yet contacted" },
  contacted: { label: "Contacted", tone: "violet", hint: "In conversation" },
  quoted: { label: "Quoted", tone: "amber", hint: "Waiting on a decision" },
  won: { label: "Won", tone: "green", hint: "Became a customer" },
  lost: { label: "Lost", tone: "neutral", hint: "Didn't go ahead" },
};
