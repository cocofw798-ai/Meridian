import { T } from "@/components/i18n/lang-provider";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { getPlan, type PaidPlanId } from "@/lib/plans";

/** Small label marking a paid feature. */
export function PlanBadge({ plan }: { plan: PaidPlanId }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold tracking-wide text-surface uppercase">
      <Icon name="sparkles" className="h-3 w-3" />
      {getPlan(plan).name}
    </span>
  );
}

/** "This is part of Pro" with a way to the plans page. */
export function UpgradeNote({ orgId, plan, title, children }: { orgId: string; plan: PaidPlanId; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-ink/15 bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
          <PlanBadge plan={plan} />
          {title}
        </p>
        {children ? <p className="mt-1 text-sm text-ink-soft">{children}</p> : null}
      </div>
      <ButtonLink href={`/o/${orgId}/billing`} variant="secondary" size="sm" className="shrink-0">
        <T>See plans</T>
      </ButtonLink>
    </div>
  );
}

/** A thin bar for "3 of 10 used". */
export function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const full = limit !== null && used >= limit;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-soft">{label}</span>
        <span className="font-medium text-ink tabular-nums">{limit === null ? `${used} · no limit` : `${used} of ${limit}`}</span>
      </div>
      {limit !== null ? (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
          <div className={full ? "h-full rounded-full bg-clay-500" : "h-full rounded-full bg-brand-500"} style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}
