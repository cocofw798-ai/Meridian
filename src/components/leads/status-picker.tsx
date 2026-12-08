"use client";

import { useActionState } from "react";
import { idleState } from "@/lib/action-state";
import { cn } from "@/lib/cn";
import type { LeadStatus } from "@/lib/types";
import { setLeadStatus } from "@/modules/leads/actions";
import { LEAD_STATUSES } from "@/modules/leads/schema";
import { STATUS_META } from "@/modules/leads/status";

const ACTIVE: Record<LeadStatus, string> = {
  new: "bg-sky-600 text-white border-sky-600",
  contacted: "bg-violet-600 text-white border-violet-600",
  quoted: "bg-amber-500 text-white border-amber-500",
  won: "bg-emerald-600 text-white border-emerald-600",
  lost: "bg-ink-soft text-white border-ink-soft",
};

/** One-tap pipeline stage selector. */
export function StatusPicker({ organizationId, leadId, status }: { organizationId: string; leadId: string; status: LeadStatus }) {
  const [state, action, pending] = useActionState(setLeadStatus, idleState);
  return (
    <form action={action}>
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="leadId" value={leadId} />
      <div role="group" aria-label="Lead status" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {LEAD_STATUSES.map((s) => (
          <button
            key={s}
            type="submit"
            name="status"
            value={s}
            disabled={pending}
            aria-pressed={s === status}
            className={cn(
              "min-h-10 shrink-0 rounded-full border px-3.5 text-sm font-medium transition disabled:opacity-60",
              s === status ? ACTIVE[s] : "border-line bg-surface text-ink-soft hover:border-ink-faint hover:text-ink",
            )}
          >
            {STATUS_META[s].label}
          </button>
        ))}
      </div>
      {state.status === "error" ? <p className="mt-2 text-sm text-red-700">{state.message}</p> : null}
    </form>
  );
}
