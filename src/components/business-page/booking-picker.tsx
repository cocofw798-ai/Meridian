"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextAreaField, TextField, useFormResult } from "@/components/ui/action-form";
import { cn } from "@/lib/cn";
import { BOOKING_TEXTS, type BookingTexts } from "@/lib/i18n/texts";
import { bookTime } from "@/modules/business-page/actions";

type Day = { key: string; label: string; weekday: string; slots: string[] };

function groupSlots(slots: string[], timeZone: string, locale: string): Day[] {
  const key = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const day = new Intl.DateTimeFormat(locale, { timeZone, day: "numeric", month: "short" });
  const weekday = new Intl.DateTimeFormat(locale, { timeZone, weekday: "short" });
  const days: Day[] = [];
  for (const s of slots) {
    const d = new Date(s);
    const k = key.format(d);
    const last = days.at(-1);
    if (last?.key === k) last.slots.push(s);
    else days.push({ key: k, label: day.format(d), weekday: weekday.format(d), slots: [s] });
  }
  return days;
}

function Form({ slug, lang, x, chosen, chosenLabel, onChange }: { slug: string; lang: string; x: BookingTexts; chosen: string; chosenLabel: string; onChange: () => void }) {
  const state = useFormResult();
  if (state.status === "success") {
    return (
      <div className="py-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-brand-700">
          <Icon name="check" className="h-7 w-7" />
        </span>
        <p className="mt-4 text-lg font-semibold">{x.thanks}</p>
        <p className="mt-1 text-sm text-ink-soft">{chosenLabel}</p>
        <p className="mt-1 text-sm text-ink-soft">{x.soon}</p>
      </div>
    );
  }
  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
        <span>
          <span className="block text-xs font-medium tracking-wide text-ink-soft uppercase">{x.yourTime}</span>
          <span className="font-semibold">{chosenLabel}</span>
        </span>
        <button type="button" onClick={onChange} className="min-h-11 rounded-xl px-3 text-sm font-medium text-brand-700 hover:bg-surface">
          {x.change}
        </button>
      </div>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="startsAt" value={chosen} />
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <TextField name="name" label={x.name} autoComplete="name" required maxLength={200} />
      <TextField name="email" label={x.email} type="email" inputMode="email" autoComplete="email" maxLength={254} />
      <TextField name="phone" label={x.phone} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} hint={x.phoneHint} />
      <TextAreaField name="message" label={x.message} maxLength={2000} rows={3} />
      <SubmitButton className="w-full" pendingLabel={x.booking}>
        {x.book}
      </SubmitButton>
    </>
  );
}

/** Pick a day, then a free time, then leave a name and a way to reach you. */
export function BookingPicker({
  slug,
  slots,
  timeZone,
  locale,
  lang = "en",
  texts = BOOKING_TEXTS,
}: {
  slug: string;
  slots: string[];
  timeZone: string;
  /** For dates and times, e.g. "nl-NL". */
  locale: string;
  lang?: string;
  texts?: BookingTexts;
}) {
  const x = texts;
  const days = useMemo(() => groupSlots(slots, timeZone, locale), [slots, timeZone, locale]);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const time = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit" }), [locale, timeZone]);
  const full = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }), [locale, timeZone]);

  if (!days.length) return <p className="text-sm text-ink-soft">{x.noTimes}</p>;

  const day = days.find((d) => d.key === dayKey) ?? days[0];

  if (chosen) {
    return (
      <ActionForm action={bookTime} hideSuccess className="relative space-y-4">
        <Form slug={slug} lang={lang} x={x} chosen={chosen} chosenLabel={full.format(new Date(chosen))} onChange={() => setChosen(null)} />
      </ActionForm>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium">{x.pickDay}</p>
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
          {days.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDayKey(d.key)}
              aria-pressed={d.key === day.key}
              className={cn(
                "flex min-h-14 min-w-16 shrink-0 snap-start flex-col items-center justify-center rounded-2xl border px-3 text-sm transition-colors",
                d.key === day.key ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink/40",
              )}
            >
              <span className="text-xs capitalize opacity-80">{d.weekday}</span>
              <span className="font-semibold">{d.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">{x.pickTime}</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {day.slots.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setChosen(s)}
              className="min-h-11 rounded-xl border border-line bg-surface text-sm font-semibold tabular-nums transition-colors hover:border-ink hover:bg-muted"
            >
              {time.format(new Date(s))}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
