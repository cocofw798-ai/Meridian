import type { LeadStatus } from "@/lib/types";

export type SummaryLead = { id: string; status: LeadStatus; createdAt: string; valueMinor: number | null };

export type LeadsSummary = {
  openCount: number;
  /** Quote value of open leads (best quote each). */
  openValueMinor: number;
  newThisWeek: number;
  counts: { new: number; contacted: number; quoted: number };
  /** New leads nobody has answered for over a day: the ones to call first. */
  waiting: number;
  oldestWaitingDays: number | null;
};

const DAY_MS = 86_400_000;

/** The numbers above the leads: what's open, what it's worth, who's waiting on you. */
export function summarizeLeads(open: SummaryLead[], now: number): LeadsSummary {
  const counts = { new: 0, contacted: 0, quoted: 0 };
  let value = 0, week = 0, waiting = 0, oldest: number | null = null;
  for (const l of open) {
    if (l.status === "new" || l.status === "contacted" || l.status === "quoted") counts[l.status]++;
    value += l.valueMinor ?? 0;
    const age = (now - Date.parse(l.createdAt)) / DAY_MS;
    if (age <= 7) week++;
    if (l.status === "new" && age >= 1) {
      waiting++;
      oldest = Math.max(oldest ?? 0, Math.floor(age));
    }
  }
  return { openCount: open.length, openValueMinor: value, newThisWeek: week, counts, waiting, oldestWaitingDays: oldest };
}

/** Whole days a new lead has waited for an answer, or null when it's under a day or no longer new. */
export function waitingDays(status: LeadStatus, createdAt: string, now: number): number | null {
  if (status !== "new") return null;
  const d = Math.floor((now - Date.parse(createdAt)) / DAY_MS);
  return d >= 1 ? d : null;
}
