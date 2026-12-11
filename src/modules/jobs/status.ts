import type { BadgeTone } from "@/components/ui/badge";

export type JobStatusKey = "planned" | "busy" | "done" | "invoiced" | "cancelled";

export const JOB_STATUS_META: Record<JobStatusKey, { label: string; tone: BadgeTone; next?: { status: JobStatusKey; label: string } }> = {
  planned: { label: "Planned", tone: "sky", next: { status: "busy", label: "Start the job" } },
  busy: { label: "Busy", tone: "amber", next: { status: "done", label: "Mark as done" } },
  done: { label: "Done", tone: "green" },
  invoiced: { label: "Invoiced", tone: "brand" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** "2 h 15 min" */
export function hoursLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
