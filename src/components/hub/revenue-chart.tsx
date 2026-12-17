"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/components/i18n/lang-provider";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { useSprings } from "@/lib/use-springs";
import type { MonthTotal } from "@/modules/quotes/queries";

const H = 210;
const TOP = 34;
const SUN = 12;
const BOTTOM = 30;
const INSET = 14;

/** Tangents for a smooth curve that never overshoots (Fritsch–Carlson). */
function tangents(ys: number[]): number[] {
  const n = ys.length;
  if (n < 2) return ys.map(() => 0);
  const d = ys.slice(1).map((y, i) => y - ys[i]);
  const m = ys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return m;
}

/** Rounds up to a tidy step (1, 1.5, 2 … 8) × a power of ten, for tidy axis labels. */
function niceCeil(v: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)));
  const f = v / p;
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => f <= s) ?? 10) * p;
}

/** The curve's value at a fractional month index. */
function valueAt(ys: number[], m: number[], f: number): number {
  const i = Math.max(0, Math.min(ys.length - 2, Math.floor(f)));
  const t = Math.max(0, Math.min(1, f - i));
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * m[i + 1];
}

/**
 * Accepted quote value per month as a smooth line. 6M/12M slides the window
 * on springs; drag or hover along it to read any month.
 */
export function RevenueChart({ months, currency }: { months: MonthTotal[]; currency: string }) {
  const t = useT();
  const id = useId().replace(/:/g, "");
  const n = months.length;
  const canSwitch = n > 6;
  const [range, setRange] = useState<6 | 12>(canSwitch ? 12 : 6);
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const start = Math.max(0, n - range);
  const visible = months.slice(start);
  const total = visible.reduce((s, m) => s + m.totalMinor, 0);
  const avg = visible.length ? total / visible.length : 0;
  const peak = Math.max(1, ...visible.map((m) => m.totalMinor));
  const above = visible.filter((m) => m.totalMinor > avg).length;
  const focus = hover ?? n - 1;

  const [w, max, avgS, cursor, totalS] = useSprings([start, niceCeil(peak * 1.12), avg, focus, total], { stiffness: 140, damping: 22 });

  const plotH = H - TOP - BOTTOM;
  const span = Math.max(1, n - 1 - w);
  const x = (i: number) => INSET + ((i - w) / span) * (width - INSET * 2);
  const y = (v: number) => TOP + (1 - v / Math.max(1, max)) * plotH;
  const ys = months.map((m) => y(m.totalMinor));
  const ms = tangents(ys);

  let line = "";
  for (let i = 0; i < n; i++) {
    if (i === 0) line = `M${x(0)},${ys[0]}`;
    else {
      const dx = (x(i) - x(i - 1)) / 3;
      line += ` C${x(i - 1) + dx},${ys[i - 1] + ms[i - 1] / 3} ${x(i) - dx},${ys[i] - ms[i] / 3} ${x(i)},${ys[i]}`;
    }
  }
  const area = n ? `${line} L${x(n - 1)},${TOP + plotH} L${x(0)},${TOP + plotH} Z` : "";
  const cx = x(cursor);
  const cy = valueAt(ys, ms, cursor);
  const shown = months[focus];

  const pick = (clientX: number) => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const f = start + ((clientX - r.left - INSET) / (r.width - INSET * 2)) * (n - 1 - start);
    setHover(Math.max(start, Math.min(n - 1, Math.round(f))));
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-[0.12em] text-chrome-soft uppercase">{t("Won")}</p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[36px] leading-none tabular-nums sm:text-[44px]">{formatMoney(Math.round(totalS), currency, { compact: true })}</span>
            <span className="text-sm text-chrome-soft">
              {t(range === 12 ? "in 12 months" : "in 6 months")}
              {total > 0 ? ` · ${t("{n} of {total} above average", { n: above, total: visible.length })}` : ""}
            </span>
          </p>
        </div>
        {canSwitch ? (
          <div role="tablist" data-demo-allow aria-label={t("Period")} className="relative grid grid-cols-2 rounded-full bg-white/[.07] p-1 text-xs font-semibold ring-1 ring-white/10">
            <span
              aria-hidden
              className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm transition-transform duration-500 ease-[cubic-bezier(.34,1.56,.64,1)]"
              style={{ transform: range === 12 ? "translateX(100%)" : undefined }}
            />
            {([6, 12] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={range === r}
                onClick={() => {
                  setRange(r);
                  setHover(null);
                }}
                className={cn("relative z-10 min-w-12 rounded-full px-3 py-1.5 transition-colors", range === r ? "text-zinc-950" : "text-chrome-soft hover:text-chrome-ink")}
              >
                {r}M
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-chrome-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-chrome-accent" />
          {t("Accepted quotes")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t border-dashed border-chrome-soft" />
          {t("Monthly average")} · {formatMoney(Math.round(avg), currency, { compact: true })}
        </span>
      </p>

      <div
        ref={box}
        className="relative mt-2 touch-pan-y select-none"
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <svg width="100%" height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={t("Accepted quotes per month")} className="block overflow-visible">
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand-400)" stopOpacity="0.32" />
              <stop offset="100%" stopColor="var(--color-brand-400)" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`${id}-clip`}>
              <rect x={INSET - 6} y={0} width={width - INSET * 2 + 12} height={H} />
            </clipPath>
          </defs>

          {[0, 0.5, 1].map((g) => (
            <g key={g}>
              <line x1={INSET} x2={width - INSET} y1={TOP + plotH * (1 - g)} y2={TOP + plotH * (1 - g)} stroke="white" strokeOpacity={g === 0 ? 0.14 : 0.06} />
              {g > 0 ? (
                <text x={INSET} y={TOP + plotH * (1 - g) - 5} className="fill-chrome-soft text-[10px] tabular-nums">
                  {formatMoney(Math.round(max * g), currency, { compact: true })}
                </text>
              ) : null}
            </g>
          ))}

          <g clipPath={`url(#${id}-clip)`}>
            <path d={area} fill={`url(#${id}-fill)`} className="chart-fade" />
            <line x1={INSET} x2={width - INSET} y1={y(avgS)} y2={y(avgS)} stroke="#a1a1aa" strokeOpacity="0.7" strokeDasharray="4 5" />
            <path d={line} fill="none" stroke="var(--color-brand-400)" strokeWidth={2.25} strokeLinecap="round" pathLength={1} className="chart-draw" />
          </g>

          {/* The meridian: a line through the chosen month with the sun at its top, like the logo. */}
          <line x1={cx} x2={cx} y1={SUN} y2={TOP + plotH} stroke="white" strokeOpacity="0.22" strokeWidth={1.5} strokeLinecap="round" />
          <circle cx={cx} cy={SUN} r={10} fill="var(--color-brand-400)" fillOpacity="0.16" className={hover === null ? "sun-pulse" : undefined} style={{ transformOrigin: `${cx}px ${SUN}px` }} />
          <circle cx={cx} cy={SUN} r={5} fill="var(--color-brand-400)" />
          <circle cx={cx} cy={cy} r={3.5} fill="var(--color-chrome)" stroke="var(--color-brand-400)" strokeWidth={2} />

          {months.map((m, i) => {
            const o = Math.max(0, Math.min(1, i - w + 1));
            if (o === 0) return null;
            const dense = width / Math.max(1, n - 1 - w) < 34 && (n - 1 - i) % 2 === 1;
            return (
              <text
                key={m.month}
                x={x(i)}
                y={H - 8}
                textAnchor="middle"
                opacity={dense ? 0 : o}
                className={cn("text-[10px]", i === focus ? "fill-chrome-ink font-semibold" : "fill-chrome-soft")}
              >
                {m.label}
              </text>
            );
          })}
        </svg>

        {shown ? (
          <div
            className="pointer-events-none absolute rounded-full bg-white px-2.5 py-1 text-xs whitespace-nowrap text-zinc-950 shadow-raised"
            style={{ top: SUN - 12, left: cx, transform: cx > width - 150 ? "translateX(calc(-100% - 16px))" : "translateX(16px)" }}
          >
            <span className="text-ink-faint">{shown.label}</span> <span className="font-semibold tabular-nums">{formatMoney(shown.totalMinor, currency)}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
