import Link from "next/link";
import type { ReactNode } from "react";
import { T } from "@/components/i18n/lang-provider";
import { tx } from "@/components/i18n/tx";
import { Icon, type IconName } from "@/components/icons";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";

export type Segment = { key: string; label: string; value: number; shown: ReactNode; bar: string; href: string };
export type SideTile = { icon: IconName; label: string; value: ReactNode; note: ReactNode; tone?: "warn" };

/**
 * The money at the top of a list page: one big number on the dark panel, a
 * bar of where things stand (each part a link to that tab), and two small
 * tiles beside it.
 */
export function MoneySummary({
  label,
  totalMinor,
  currency,
  note,
  barLabel,
  segments,
  side,
}: {
  label: string;
  totalMinor: number;
  currency: string;
  note: ReactNode;
  barLabel: string;
  segments: Segment[];
  side: SideTile[];
}) {
  const sum = segments.reduce((a, s) => a + s.value, 0);
  return (
    <div className="mb-5 grid gap-3 lg:grid-cols-3">
      <section className="animate-enter relative flex flex-col overflow-hidden rounded-3xl hero-panel bg-chrome p-5 text-white shadow-glow sm:p-6 lg:col-span-2" style={stagger(0)}>
        <p className="relative text-xs font-medium tracking-wide text-chrome-soft uppercase"><T>{label}</T></p>
        <p className="relative mt-1 font-display text-4xl tracking-tight tabular-nums sm:text-5xl">
          <CountUp value={totalMinor} currency={currency} />
        </p>
        <p className="relative mt-1 text-sm text-chrome-soft">{tx(note)}</p>

        <div className="relative mt-5 lg:mt-auto lg:pt-6" data-demo-allow>
          <p className="mb-2 text-xs text-chrome-soft"><T>{barLabel}</T></p>
          <div className="animate-grow-x flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/10" style={stagger(1)}>
            {sum > 0
              ? segments.map((s) =>
                  s.value > 0 ? (
                    <Link
                      key={s.key}
                      href={s.href}
                      scroll={false}
                      aria-label={`${tx(s.label)}: ${typeof s.shown === "string" ? s.shown : s.value}`}
                      className={cn("h-full transition-opacity first:rounded-l-full last:rounded-r-full hover:opacity-80", s.bar)}
                      style={{ width: `${(s.value / sum) * 100}%` }}
                    />
                  ) : null,
                )
              : null}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {segments.map((s) => (
              <li key={s.key}>
                <Link href={s.href} scroll={false} className="inline-flex items-center gap-2 text-chrome-soft transition-colors hover:text-white">
                  <span aria-hidden className={cn("h-2 w-2 rounded-full", s.bar)} />
                  <T>{s.label}</T>
                  <span className="font-medium text-white tabular-nums">{s.shown}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        {side.map((s, i) => (
          <li
            key={s.label}
            className="animate-enter flex flex-col justify-between gap-3 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5"
            style={stagger(i + 1)}
          >
            <span
              className={cn(
                "grid h-9 w-9 place-items-center rounded-xl",
                s.tone === "warn" ? "bg-brick-50 text-brick-600" : "bg-muted text-ink-soft",
              )}
            >
              <Icon name={s.icon} className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-2xl leading-tight tracking-tight tabular-nums">{s.value}</span>
              <span className="block text-xs text-ink-faint">
                <T>{s.label}</T>
                {s.note ? <> · {tx(s.note)}</> : null}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
