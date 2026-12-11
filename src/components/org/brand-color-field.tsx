"use client";

import { T } from "@/components/i18n/lang-provider";
import { useState } from "react";
import { useFormResult } from "@/components/ui/action-form";
import { cn } from "@/lib/cn";

const PRESETS = ["#10b981", "#0ea5e9", "#4f46e5", "#7c3aed", "#e11d48", "#ea580c", "#d97706", "#334155", "#18181b"];

/** Pick the colour quotes and invoices are accented with. Empty means Meridian's own. */
export function BrandColorField({ defaultValue, disabled }: { defaultValue: string | null; disabled?: boolean }) {
  const state = useFormResult();
  const [value, setValue] = useState(state.values?.brandColor ?? defaultValue ?? "");
  const error = state.fieldErrors?.brandColor?.[0];
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="text-[13px] font-medium text-ink"><T>Brand colour</T></legend>
      <input type="hidden" name="brandColor" value={value} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setValue("")}
          aria-pressed={value === ""}
          className={cn(
            "min-h-11 rounded-full border px-3 text-sm transition-colors disabled:opacity-60",
            value === "" ? "border-ink bg-ink text-surface" : "border-line bg-surface text-ink-soft hover:border-ink/30",
          )}
        >
          <T>None</T>
        </button>
        {PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValue(c)}
            aria-label={`Use ${c}`}
            aria-pressed={value === c}
            className={cn(
              "grid h-11 w-11 place-items-center rounded-full transition-transform hover:scale-105 disabled:opacity-60",
              value === c ? "ring-2 ring-ink ring-offset-2" : "",
            )}
          >
            <span className="h-8 w-8 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]" style={{ backgroundColor: c }} />
          </button>
        ))}
        <label className="relative grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-dashed border-line" title="Any colour">
          <span className="sr-only"><T>Pick any colour</T></span>
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#10b981"}
            onChange={(e) => setValue(e.target.value.toLowerCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span aria-hidden className="text-lg leading-none text-ink-soft">+</span>
        </label>
      </div>
      {value ? (
        <p className="flex items-center gap-2 text-xs text-ink-soft">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: value }} /> {value}
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </fieldset>
  );
}
