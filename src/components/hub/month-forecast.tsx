"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/components/i18n/lang-provider";
import { formatMoney } from "@/lib/money";
import { useSprings } from "@/lib/use-springs";

const R = 44;
const C = 2 * Math.PI * R;

/**
 * This month so far, plus what is likely if you win a share of the quotes
 * still out. The slider starts at your real win rate; the ring follows it on
 * springs. Solid green is won, pale green is likely, against the goal (or,
 * without one, your best month).
 */
export function MonthForecast({
  wonMinor,
  openMinor,
  winRate,
  goalMinor,
  bestMinor,
  currency,
  action,
}: {
  wonMinor: number;
  openMinor: number;
  /** 0–1 from answered quotes, or null when none were answered yet. */
  winRate: number | null;
  goalMinor: number | null;
  bestMinor: number;
  currency: string;
  action?: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const real = winRate === null ? 50 : Math.round(winRate * 100);
  const [pct, setPct] = useState(real);
  const likely = wonMinor + Math.round((openMinor * pct) / 100);
  const target = Math.max(1, goalMinor ?? Math.max(bestMinor, likely));
  const [wonS, likelyS, likelyMoney] = useSprings([Math.min(1, wonMinor / target), Math.min(1, likely / target), likely], { stiffness: 160, damping: 20 });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold">{t("This month")}</h2>
          <p className="text-sm text-ink-soft">{goalMinor ? t("Against your goal of {amount}", { amount: formatMoney(goalMinor, currency, { compact: true }) }) : t("Against your best month")}</p>
        </div>
        {action}
      </div>

      <div className="grid flex-1 items-center gap-5 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-5">
        <span className="relative mx-auto grid h-32 w-32 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden>
              {/* The globe and its meridian, from the logo. */}
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" className="stroke-muted" />
              <line x1="50" y1="14" x2="50" y2="86" className="stroke-line" strokeWidth="1" strokeDasharray="2 3" />
              <g transform="rotate(-90 50 50)">
                <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" strokeLinecap="round" className="stroke-brand-200" strokeDasharray={`${likelyS * C} ${C}`} />
                <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" strokeLinecap="round" className="stroke-brand-500" strokeDasharray={`${wonS * C} ${C}`} />
              </g>
              <circle cx="50" cy="6" r="4" className="fill-brand-500" />
            </svg>
            <span className="relative text-center">
              <span className="block font-display text-xl leading-none tabular-nums">{formatMoney(Math.round(likelyMoney), currency, { compact: true })}</span>
              <span className="mt-1 block text-[11px] text-ink-faint">{t("likely")}</span>
            </span>
          </span>
        <div className="min-w-0 space-y-4">
          <ul className="grid grid-cols-2 gap-3 text-sm">
            <li className="rounded-xl bg-muted/70 px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs text-ink-soft"><span className="h-2 w-2 rounded-full bg-brand-500" />{t("Won")}</span>
              <span className="mt-0.5 block font-semibold tabular-nums">{formatMoney(wonMinor, currency, { compact: true })}</span>
            </li>
            <li className="rounded-xl bg-muted/70 px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs text-ink-soft"><span className="h-2 w-2 rounded-full bg-brand-200" />{t("Waiting")}</span>
              <span className="mt-0.5 block font-semibold tabular-nums">{formatMoney(openMinor, currency, { compact: true })}</span>
            </li>
          </ul>
          <div data-demo-allow>
          <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-ink-soft">{t("If you win")}</span>
            <span className="font-semibold tabular-nums">{t("{n}% of what's waiting", { n: pct })}</span>
          </label>
          <input
            id={id}
            type="range"
            min={0}
            max={100}
            step={5}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            disabled={openMinor === 0}
            className="forecast-range mt-2 w-full"
            style={{ "--p": `${pct}%` } as CSSProperties}
          />
          <p className="mt-1.5 text-xs text-ink-faint">
            {winRate === null ? t("No answered quotes yet, so this starts at 50%.") : t("Starts at your real win rate, {n}%.", { n: real })}
          </p>
          </div>
        </div>
      </div>
    </div>
  );
}
