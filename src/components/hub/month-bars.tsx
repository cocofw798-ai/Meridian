import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { MonthTotal } from "@/modules/quotes/queries";

/** Six little arches: accepted quote value per month, this month highlighted. */
export function MonthBars({ months, currency }: { months: MonthTotal[]; currency: string }) {
  const max = Math.max(1, ...months.map((m) => m.totalMinor));
  const last = months.at(-1)?.totalMinor ?? 0;
  const prev = months.at(-2)?.totalMinor ?? 0;
  const change = prev > 0 ? Math.round(((last - prev) / prev) * 100) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm text-ink-soft">Accepted quotes per month</p>
        {change !== null ? (
          <p className={`text-sm font-semibold ${change >= 0 ? "text-brand-700" : "text-clay-700"}`}>
            {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% vs last month
          </p>
        ) : null}
      </div>
      <ol className="mt-4 grid h-40 grid-cols-6 items-end gap-2.5">
        {months.map((m, i) => {
          const current = i === months.length - 1;
          const h = m.totalMinor ? Math.max(8, (m.totalMinor / max) * 100) : 3;
          return (
            <li key={m.month} className="flex h-full flex-col items-center justify-end gap-1.5">
              <span className={`text-[11px] tabular-nums ${current ? "font-semibold text-ink" : "text-ink-faint"}`}>
                {m.totalMinor ? formatMoney(m.totalMinor, currency, { compact: true }) : ""}
              </span>
              <span
                title={formatMoney(m.totalMinor, currency)}
                className={`arch-sm animate-rise block w-full ${current ? "bg-gradient-to-t from-brand-600 to-brand-400" : "bg-saffron-200"}`}
                style={{ height: `${h}%`, ...stagger(i) }}
              />
              <span className={`text-xs ${current ? "font-semibold text-ink" : "text-ink-soft"}`}>{m.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
