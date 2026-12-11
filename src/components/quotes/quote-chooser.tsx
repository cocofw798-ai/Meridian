"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { RespondToQuote } from "@/components/quotes/respond";
import type { ChoiceTexts, RespondTexts } from "@/lib/i18n/texts";
import { cn } from "@/lib/cn";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { lineCounts, lineInOption, totalsFor, type OptionLine } from "@/modules/quotes/options";

export type ChooserLine = OptionLine & {
  id: string;
  description: string;
  quantity: number;
  unitPriceMinor: number;
  taxRateBp: number;
};

function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => vars[key] ?? whole);
}

/**
 * The customer picks one of the options and ticks extras; the total
 * follows as they go and is sent with their acceptance. With `answer`
 * unset it only shows what was chosen (after answering, or when closed).
 */
export function QuoteChooser({
  lines,
  names,
  recommended,
  chosen,
  chosenExtras,
  currency,
  locale,
  depositPercent,
  texts: x,
  answer,
}: {
  lines: ChooserLine[];
  names: string[] | null;
  recommended: number | null;
  chosen: number | null;
  chosenExtras: string[];
  currency: string;
  /** Intl locale for numbers. */
  locale: string;
  depositPercent: number | null;
  texts: ChoiceTexts;
  answer?: { publicKey: string; customerName: string; lang: string; texts: RespondTexts };
}) {
  const [pkg, setPkg] = useState(chosen ?? recommended ?? 1);
  const [extras, setExtras] = useState<Set<string>>(() => new Set(chosenExtras));
  const live = Boolean(answer);
  const money = (minor: number) => formatMoney(minor, currency, { locale });
  const totals = totalsFor(lines, names, pkg, extras);
  const shared = lines.filter((l) => !l.optional && (!names || l.package === null));
  const offeredExtras = lines.filter((l) => l.optional && lineInOption(l, names, pkg));
  const shownExtras = live ? offeredExtras : offeredExtras.filter((l) => extras.has(l.id));

  const lineMeta = (l: ChooserLine) =>
    `${formatQuantity(l.quantity, locale)} × ${money(l.unitPriceMinor)}${l.taxRateBp ? ` · ${fill(x.rateTax, { rate: formatPercent(l.taxRateBp, locale) })}` : ""}`;

  const toggle = (id: string) =>
    setExtras((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Options in the order offered, the recommended one marked.
  const optionCards = names
    ? names.map((name, i) => {
        const n = i + 1;
        const own = lines.filter((l) => !l.optional && l.package === n);
        const base = totalsFor(lines, names, n).totalMinor;
        return { n, name, own, base };
      })
    : [];

  return (
    <div className="mt-6 space-y-6">
      {names ? (
        <fieldset>
          <legend className="text-[15px] font-semibold">{live ? x.chooseOption : x.yourChoice}</legend>
          <div className="mt-3 grid gap-3">
            {optionCards
              .filter((o) => live || o.n === pkg)
              .map((o) => {
                const selected = o.n === pkg;
                return (
                  <label
                    key={o.n}
                    data-demo-allow
                    className={cn(
                      "relative block rounded-2xl border p-4 transition-[border-color,box-shadow,background-color] break-inside-avoid",
                      live && "cursor-pointer",
                      selected ? "border-brand-500 bg-brand-50/50 shadow-[0_0_0_3px_rgb(16_185_129/0.15)]" : "border-line hover:border-ink/25",
                    )}
                  >
                    <input
                      type="radio"
                      name="option-choice"
                      value={o.n}
                      checked={selected}
                      disabled={!live}
                      onChange={() => setPkg(o.n)}
                      className="sr-only"
                    />
                    <span className="flex items-start justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className={cn(
                            "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2",
                            selected ? "border-brand-600 bg-brand-600 text-white" : "border-line",
                          )}
                        >
                          {selected ? <Icon name="check" className="h-3 w-3" strokeWidth={3} /> : null}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold break-words">{o.name}</span>
                          {o.n === recommended ? (
                            <span className="mt-0.5 inline-flex rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">{x.recommended}</span>
                          ) : null}
                        </span>
                      </span>
                      <span className="shrink-0 font-display text-xl tabular-nums">{money(o.base)}</span>
                    </span>
                    {o.own.length ? (
                      <ul className="mt-3 space-y-1.5 border-t border-line/70 pt-3 text-sm">
                        {o.own.map((l) => (
                          <li key={l.id} className="flex items-start justify-between gap-3">
                            <span className="min-w-0">
                              <span className="block break-words">{l.description}</span>
                              <span className="block text-xs text-ink-soft tabular-nums">{lineMeta(l)}</span>
                            </span>
                            <span className="tabular-nums">{money(l.subtotalMinor)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </label>
                );
              })}
          </div>
        </fieldset>
      ) : null}

      {shared.length ? (
        <section>
          {names ? <h3 className="text-[15px] font-semibold">{x.everyOption}</h3> : null}
          <ol className={cn("divide-y divide-line/70 border-y border-line/70", names && "mt-2")}>
            {shared.map((l) => (
              <li key={l.id} className="flex items-start gap-3 py-3.5 break-inside-avoid">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{l.description}</p>
                  <p className="mt-0.5 text-sm text-ink-soft tabular-nums">{lineMeta(l)}</p>
                </div>
                <span className="font-medium tabular-nums">{money(l.subtotalMinor)}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {shownExtras.length ? (
        <section>
          <h3 className="text-[15px] font-semibold">{x.extras}</h3>
          {live ? <p className="mt-0.5 text-sm text-ink-soft">{x.extrasHint}</p> : null}
          <ul className="mt-2 space-y-2">
            {shownExtras.map((l) => {
              const on = extras.has(l.id);
              return (
                <li key={l.id}>
                  <label
                    data-demo-allow
                    className={cn(
                      "flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors break-inside-avoid",
                      live && "cursor-pointer",
                      on ? "border-brand-500 bg-brand-50/50" : "border-line hover:bg-muted/50",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!live}
                      onChange={() => toggle(l.id)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-brand-600"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium break-words">{l.description}</span>
                      <span className="block text-sm text-ink-soft tabular-nums">{lineMeta(l)}</span>
                    </span>
                    <span className="font-medium tabular-nums">+{money(l.subtotalMinor)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="ml-auto max-w-xs space-y-1.5 text-sm break-inside-avoid">
        <p className="flex justify-between text-ink-soft"><span>{x.subtotal}</span><span className="tabular-nums">{money(totals.subtotalMinor)}</span></p>
        <p className="flex justify-between text-ink-soft"><span>{x.tax}</span><span className="tabular-nums">{money(totals.taxMinor)}</span></p>
        <p className="flex justify-between border-t border-line pt-2 font-display text-xl">
          <span>{x.total}</span>
          <span key={totals.totalMinor} className="animate-enter tabular-nums">{money(totals.totalMinor)}</span>
        </p>
        {depositPercent ? (
          <p className="flex justify-between font-medium">
            <span>{fill(x.deposit, { percent: formatPercent(depositPercent * 100, locale) })}</span>
            <span className="tabular-nums">{money(Math.round((totals.totalMinor * depositPercent) / 100))}</span>
          </p>
        ) : null}
      </div>

      {answer ? (
        <div className="print:hidden">
          <RespondToQuote
            publicKey={answer.publicKey}
            totalLabel={money(totals.totalMinor)}
            customerName={answer.customerName}
            lang={answer.lang}
            texts={answer.texts}
            choices={{ package: names ? pkg : null, extras: [...extras].filter((id) => lines.some((l) => l.id === id && lineCounts(l, names, pkg, extras))) }}
          />
        </div>
      ) : null}
    </div>
  );
}
