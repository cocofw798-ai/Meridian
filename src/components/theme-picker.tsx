"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { THEMES, THEME_STORAGE_KEY, type ThemeId } from "@/lib/themes";

function apply(id: ThemeId) {
  if (id === "editorial") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Storage unavailable: the style still applies for this visit.
  }
}

/** Lets people try each visual style; the choice is remembered on this device. */
export function ThemePicker() {
  const [current, setCurrent] = useState<ThemeId>("editorial");
  useEffect(() => {
    // Read the style chosen before this page loaded.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrent((document.documentElement.dataset.theme as ThemeId | undefined) ?? "editorial");
  }, []);
  return (
    <div className="grid grid-cols-2 gap-3">
      {THEMES.map((t) => {
        const active = t.id === current;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              apply(t.id);
              setCurrent(t.id);
            }}
            aria-pressed={active}
            className={cn(
              "relative rounded-xl border p-3 text-left transition-all active:scale-[.98]",
              active ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink-faint",
            )}
          >
            <span className="flex h-10 overflow-hidden rounded-lg">
              {t.swatches.map((c) => (
                <span key={c} className="flex-1" style={{ background: c }} />
              ))}
            </span>
            <span className="mt-2.5 block text-sm font-semibold">{t.name}</span>
            <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{t.note}</span>
            {active ? (
              <span className="absolute top-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-canvas">
                <Icon name="check" className="h-3 w-3" strokeWidth={3} />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
