import { formatMoney } from "@/lib/money";

/** Progress towards the monthly sales goal, as an animated ring. */
export function GoalRing({ valueMinor, goalMinor, currency }: { valueMinor: number; goalMinor: number; currency: string }) {
  const pct = Math.min(100, Math.round((valueMinor / goalMinor) * 100));
  const done = valueMinor >= goalMinor;
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 44 44" className="h-16 w-16 shrink-0 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r="18" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="5" />
        <circle
          cx="22"
          cy="22"
          r="18"
          fill="none"
          stroke={done ? "#9fbb84" : "#e3a634"}
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          className="animate-ring"
          style={{ strokeDashoffset: 100 - Math.max(pct, 2) }}
        />
      </svg>
      <div className="min-w-0">
        <p className="text-xs font-medium tracking-wide text-chrome-soft uppercase">Monthly goal</p>
        <p className="font-display text-2xl leading-tight font-semibold tabular-nums">{pct}%</p>
        <p className="text-sm text-chrome-soft tabular-nums">
          {formatMoney(valueMinor, currency, { compact: true })} of {formatMoney(goalMinor, currency, { compact: true })}
          {done ? " · smashed it" : ""}
        </p>
      </div>
    </div>
  );
}
