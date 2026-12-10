"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useFormResult } from "./action-form";

type Suggestion = { value: string; hint?: string };

/** Bolds the part of a suggestion that matches what was typed. */
function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const at = text.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <b className="font-semibold text-ink">{text.slice(at, at + q.length)}</b>
      {text.slice(at + q.length)}
    </>
  );
}

/**
 * A text field that suggests values as you type (schools, majors, companies,
 * roles), like LinkedIn. Anything typed is still accepted.
 */
export function SuggestField({
  name,
  label,
  kind,
  hint,
  placeholder,
  maxLength,
  required,
  defaultValue,
}: {
  name: string;
  label: string;
  kind: "school" | "field" | "role" | "company";
  hint?: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  defaultValue?: string;
}) {
  const state = useFormResult();
  const id = useId();
  const listId = `${id}-list`;
  const errors = state.fieldErrors?.[name];
  const echoed = state.values?.[name];

  const [value, setValue] = useState(echoed ?? defaultValue ?? "");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const typed = useRef(false);

  // After a failed submit, show what was sent.
  const [lastEcho, setLastEcho] = useState(echoed);
  if (echoed !== lastEcho) {
    setLastEcho(echoed);
    if (echoed !== undefined) setValue(echoed);
  }

  useEffect(() => {
    const q = value.trim();
    if (!typed.current || !q) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/suggest?kind=${kind}&q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) return;
        const body = (await res.json()) as { items: Suggestion[] };
        // Don't suggest exactly what's already typed.
        const next = body.items.filter((s) => s.value.toLowerCase() !== q.toLowerCase() || s.hint);
        setItems(next);
        setActive(-1);
        setOpen(next.length > 0);
      } catch {
        // Aborted or offline: keep typing works without suggestions.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 140);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [value, kind]);

  function choose(s: Suggestion) {
    typed.current = false;
    setValue(s.value);
    setItems([]);
    setOpen(false);
    setActive(-1);
  }

  const showList = open && items.length > 0;

  return (
    <div className="relative space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        value={value}
        maxLength={maxLength}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? `${id}-error` : hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          typed.current = true;
          setValue(e.target.value);
        }}
        onFocus={() => setOpen(items.length > 0)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(items[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cn(
          "block min-h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink shadow-[inset_0_1px_2px_rgb(9_9_11/0.04)] sm:min-h-11 sm:text-sm",
          "transition-[border-color,box-shadow] duration-200 placeholder:text-ink-faint hover:border-ink/20",
          "focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none",
          "aria-invalid:border-brick-500",
          loading && "bg-[linear-gradient(90deg,transparent,rgb(16_185_129/0.06),transparent)] bg-[length:200%_100%]",
        )}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={`${label} suggestions`}
        hidden={!showList}
        className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-72 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-soft-lg"
      >
        {items.map((s, i) => (
          <li
            key={s.value + i}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Keep focus in the input so the tap selects instead of closing the list.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(s)}
            className={cn(
              "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg px-3 py-1.5 text-sm text-ink-soft",
              i === active ? "bg-muted text-ink" : "hover:bg-muted/70",
            )}
          >
            <span className="leading-snug">{highlight(s.value, value)}</span>
            {s.hint ? <span className="text-xs leading-snug text-ink-faint">{s.hint}</span> : null}
          </li>
        ))}
      </ul>
      {errors?.length ? (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {errors[0]}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
