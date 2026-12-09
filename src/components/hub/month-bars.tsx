import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { MonthTotal } from "@/modules/quotes/queries";

/** Accepted quote value per month as simple bars, the current month in green. */
export function MonthBars({ months, currency }: { months: MonthTotal[]; currency: string }) {
  const max = Math.max(1, ...months.map((m) => m.totalMinor));
  return (
    <ol className="grid h-44 grid-cols-6 items-end gap-3 sm:gap-5">
      {months.map((m, i) => {
        const current = i === months.length - 1;
        const h = m.totalMinor ? Math.max(4, (m.totalMinor / max) * 100) : 1.5;
        return (
          <li key={m.month} className="flex h-full flex-col items-center justify-end gap-2">
            <span className={`text-[11px] tabular-nums ${current ? "font-semibold text-ink" : "text-ink-faint"}`}>
              {m.totalMinor ? formatMoney(m.totalMinor, currency, { compact: true }) : "–"}
            </span>
            <span
              title={formatMoney(m.totalMinor, currency)}
              className={`animate-grow-y block w-full max-w-9 rounded-t-md rounded-b-sm ${current ? "bg-brand-500" : "bg-ink/[.08]"}`}
              style={{ height: `${h}%`, ...stagger(i) }}
            />
            <span className={`text-xs ${current ? "font-semibold text-ink" : "text-ink-soft"}`}>{m.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
