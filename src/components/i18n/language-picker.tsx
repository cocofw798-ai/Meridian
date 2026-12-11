"use client";

import { useTransition } from "react";
import { cn } from "@/lib/cn";
import { APP_LANGUAGES, type AppLocale } from "@/lib/i18n/app-locale";
import { setAppLanguage } from "@/modules/i18n/actions";
import { useAppLocale, useT } from "./lang-provider";

/** The app's language on this phone or computer. Customers always see their own language. */
export function LanguagePicker() {
  const current = useAppLocale();
  const t = useT();
  const [pending, start] = useTransition();

  function pick(value: AppLocale) {
    start(async () => {
      await setAppLanguage(value);
    });
  }

  return (
    <div role="radiogroup" aria-label={t("Language")} aria-busy={pending} className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", pending && "opacity-60")}>
      {APP_LANGUAGES.map((l) => (
        <button
          key={l.value}
          type="button"
          role="radio"
          aria-checked={current === l.value}
          lang={l.value}
          onClick={() => pick(l.value)}
          className={cn(
            "min-h-12 rounded-xl border px-3 text-sm transition-colors",
            current === l.value ? "border-ink bg-ink text-surface" : "border-line bg-surface text-ink-soft hover:border-ink/30 hover:text-ink",
          )}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
