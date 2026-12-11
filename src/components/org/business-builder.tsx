"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { TIMEZONES } from "@/lib/locale-options";
import { formatMoney } from "@/lib/money";
import { createOrganization } from "@/modules/organizations/actions";

const noop = () => () => {};
const timezones = new Set<string>(TIMEZONES);

function useDeviceTimezone(): string | null {
  return useSyncExternalStore(
    noop,
    () => {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return timezones.has(tz) ? tz : null;
    },
    () => null,
  );
}

/** The current minute, ticking on the client; null while rendering on the server. */
function useMinute(): number | null {
  return useSyncExternalStore(
    (onChange) => {
      const id = window.setInterval(onChange, 15_000);
      return () => window.clearInterval(id);
    },
    () => Math.floor(Date.now() / 60_000),
    () => null,
  );
}

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });

/**
 * Create a business with a live preview beside the form: the card and a first
 * quote fill in with the name, currency and local time as you type. `fields`
 * is <OrganizationFields />, rendered on the server so its option labels match.
 */
export function BusinessBuilder({ fields }: { fields: ReactNode }) {
  const deviceTz = useDeviceTimezone();
  const formBox = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [timezone, setTimezone] = useState<string | null>(null);
  const tz = timezone ?? deviceTz ?? "UTC";

  // Start the timezone on the device's own zone, unless it was already changed.
  useEffect(() => {
    const select = formBox.current?.querySelector<HTMLSelectElement>('select[name="timezone"]');
    if (deviceTz && select && select.value === "UTC") select.value = deviceTz;
  }, [deviceTz]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
      <div
        ref={formBox}
        className="build-card order-2 rounded-3xl border border-line bg-surface p-5 shadow-raised sm:p-7 lg:order-1"
        onChange={(e) => {
          const field = e.target as HTMLInputElement | HTMLSelectElement;
          if (field.name === "name") setName(field.value);
          if (field.name === "currencyCode") setCurrency(field.value);
          if (field.name === "timezone") setTimezone(field.value);
        }}
      >
        <ActionForm action={createOrganization}>
          {fields}
          <SubmitButton variant="signal" className="w-full" pendingLabel="Building…">
            <T>Build my business</T>
          </SubmitButton>
        </ActionForm>
        <p className="mt-4 text-xs text-ink-soft"><T>You&apos;ll be the owner. You can change all of this later in Settings.</T></p>
      </div>
      <BusinessPreview name={name} currency={currency} timezone={tz} />
    </div>
  );
}

function BusinessPreview({ name, currency, timezone }: { name: string; currency: string; timezone: string }) {
  const minute = useMinute();
  const shown = name.trim();
  const letter = shown.charAt(0).toUpperCase() || "?";
  const city = timezone.split("/").pop()?.replaceAll("_", " ") ?? timezone;
  const time =
    minute === null
      ? null
      : new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(minute * 60_000));
  const sample = formatMoney(125_000, currency);

  return (
    <section aria-label="Preview" className="order-1 lg:sticky lg:top-24 lg:order-2">
      <div className="build-card relative rounded-3xl border border-line bg-surface shadow-soft-lg" style={{ animationDelay: "150ms" }}>
        <div className="flex items-center justify-between border-b border-line px-5 py-2.5 font-mono text-[11px] tracking-[0.18em] uppercase">
          <span><T>Preview</T></span>
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-brand-500" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
            </span>
            <T>Live</T>
          </span>
        </div>
        <div className="flex items-center gap-4 px-5 pt-5 pb-4">
          <span
            key={letter}
            aria-hidden
            className="animate-enter-scale grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 via-brand-500 to-plum-500 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_18px_-8px_rgb(16_185_129/0.7)] font-display text-3xl"
          >
            {letter}
          </span>
          <div className="min-w-0">
            <p className={`font-display text-2xl leading-none break-words sm:text-3xl ${shown ? "" : "text-ink-faint"}`}>
              {shown || "Your business"}
            </p>
            <p className="mt-1.5 text-sm text-ink-soft">
              {currencyNames.of(currency) ?? currency}
              {time ? ` · ${time} in ${city}` : ` · ${city}`}
            </p>
          </div>
        </div>
        <div className="mx-5 mb-5 rounded-xl border border-dashed border-line p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[11px] tracking-[0.18em] text-ink-soft uppercase"><T>Your first quote</T></p>
            <p className="font-mono text-xs text-ink-soft">Q-0001</p>
          </div>
          <p className="mt-2 truncate text-sm">From {shown || "your business"}</p>
          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-ink/15 pt-3">
            <span className="text-sm text-ink-soft"><T>Example job</T></span>
            <span className="font-display text-xl tabular-nums">{sample}</span>
          </div>
        </div>
        <ol className="grid grid-cols-3 border-t border-line text-center font-mono text-[11px] tracking-[0.12em] uppercase">
          {["Catch leads", "Send quotes", "Get paid"].map((step, i) => (
            <li key={step} className={`px-2 py-3 ${i < 2 ? "border-r border-line" : "bg-brand-50 text-brand-800"}`}>
              <span className="block text-ink-soft">0{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
