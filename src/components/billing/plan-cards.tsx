import { T } from "@/components/i18n/lang-provider";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { PLANS, planPrice, type Plan, type PlanId } from "@/lib/plans";

/** The three plans side by side (stacked on phones). Pro is the one we point to. */
export function PlanCards({ current, action }: { current?: PlanId; action: (plan: Plan) => ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:items-stretch">
      {PLANS.map((plan, i) => {
        const featured = plan.id === "pro";
        const isCurrent = current === plan.id;
        return (
          <article
            key={plan.id}
            className={cn(
              "relative flex flex-col rounded-3xl border bg-surface p-5 sm:p-6",
              featured ? "border-ink shadow-soft-lg ring-1 ring-ink" : "border-line shadow-card",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-ink">{plan.name}</h3>
              {isCurrent ? (
                <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-800"><T>Your plan</T></span>
              ) : featured ? (
                <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-surface"><T>Recommended</T></span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-ink-soft">{plan.blurb}</p>
            <p className="mt-5 flex items-end gap-1.5">
              <span className="font-display text-5xl leading-none tracking-[-0.04em] text-ink">{planPrice(plan)}</span>
              <span className="pb-1 text-sm text-ink-soft">{plan.priceCents ? "/ month" : "forever"}</span>
            </p>
            <div className="mt-5">{action(plan)}</div>
            <div className="mt-6 border-t border-line pt-5">
              {i > 0 ? <p className="mb-3 text-xs font-semibold tracking-wide text-ink-faint uppercase">Everything in {PLANS[i - 1].name}, plus</p> : null}
              <ul className="space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[15px] leading-snug text-ink sm:text-sm">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
                      <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        );
      })}
    </div>
  );
}
