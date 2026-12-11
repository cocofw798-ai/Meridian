"use client";

import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { InvoicePaper } from "@/components/tools/invoice-paper";
import { inputClasses } from "@/components/ui/action-form";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import {
  CURRENCIES,
  computeInvoice,
  emptyDraft,
  emptyLine,
  localDates,
  parseDraft,
  type DraftLine,
  type InvoiceDraft,
} from "@/modules/tools/invoice-draft";
import { KINDS, type DocKind, type KindText } from "@/modules/tools/doc-kinds";
import { findTrade, tradeDraft } from "@/modules/tools/trades";
import { PAPER_LANGS, PAPER_LANG_NAMES, isPaperLang } from "@/modules/tools/paper-labels";

const noop = () => () => {};

/**
 * The free invoice maker. Everything stays in this browser: the invoice is
 * kept in localStorage and turned into a PDF by the phone's own print screen.
 */
export function InvoiceMaker({ siteHost, kind = "invoice" }: { siteHost: string; kind?: DocKind }) {
  // Only in the browser: the saved invoice and today's date live there.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  if (!ready) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Skeleton className="h-[38rem] rounded-2xl" />
        <Skeleton className="hidden h-[38rem] rounded-2xl lg:block" />
      </div>
    );
  }
  return <Maker siteHost={siteHost} k={KINDS[kind]} />;
}

function save(key: string, draft: InvoiceDraft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Private mode or storage full: it just won't be remembered.
  }
}

function startingDraft(k: KindText): { draft: InvoiceDraft; from: string | null } {
  const { today, due } = localDates(k.secondDateDays);
  let saved: InvoiceDraft | null = null;
  try {
    saved = parseDraft(localStorage.getItem(k.storageKey));
  } catch {}
  const trade = findTrade(new URLSearchParams(window.location.search).get("t") ?? "");
  if (trade) {
    const example = tradeDraft(trade, today, due);
    if (k.kind !== "invoice") example.notes = "";
    // Keep their own business details if they filled them in before.
    if (saved?.from.name.trim()) example.from = saved.from;
    return { draft: example, from: trade.name };
  }
  return { draft: saved ?? emptyDraft(today, due), from: null };
}

/** "001" → "002", "2026-7" → "2026-8"; anything else stays. */
function nextNumber(n: string) {
  const m = n.match(/^(.*?)(\d+)$/);
  if (!m) return n;
  return m[1] + String(Number(m[2]) + 1).padStart(m[2].length, "0");
}

function Maker({ siteHost, k }: { siteHost: string; k: KindText }) {
  const [{ draft, from }, setState] = useState(() => startingDraft(k));
  const [view, setView] = useState<"edit" | "preview">("edit");
  const inv = computeInvoice(draft);

  // A template link (?t=plumber) is used once; reloading keeps their edits.
  useEffect(() => {
    if (from) {
      save(k.storageKey, draft);
      window.history.replaceState(null, "", window.location.pathname);
    }
    // Only on the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(change: (d: InvoiceDraft) => InvoiceDraft) {
    setState((s) => {
      const draft = change(s.draft);
      save(k.storageKey, draft);
      return { draft, from: s.from };
    });
  }

  const setLine = (id: string, patch: Partial<DraftLine>) =>
    update((d) => ({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));

  function newInvoice() {
    const { today, due } = localDates(k.secondDateDays);
    update((d) => ({
      ...emptyDraft(today, due),
      from: d.from,
      currency: d.currency,
      notes: d.notes,
      badge: d.badge,
      lang: d.lang,
      number: nextNumber(d.number),
      lines: [emptyLine(d.lines[0]?.vat ?? "")],
    }));
    setView("edit");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function clearAll() {
    if (!window.confirm("Clear everything, including your business details?")) return;
    const { today, due } = localDates(k.secondDateDays);
    update(() => emptyDraft(today, due));
    setView("edit");
  }

  function download() {
    const title = document.title;
    const name = [draft.from.name.trim(), k.lower, draft.number.trim()].filter(Boolean).join(" ");
    document.title = name || k.title;
    window.addEventListener("afterprint", () => (document.title = title), { once: true });
    window.print();
  }

  const total = formatMoney(inv.totalMinor, draft.currency);

  return (
    <div className="pb-24 lg:pb-0 print:pb-0">
      {from ? (
        <p className="mb-5 flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
          <Icon name="sparkles" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Started from the {from.toLowerCase()} example. Change anything you like; example prices are only a guide.</span>
        </p>
      ) : null}

      {/* Phones: switch between filling in and seeing the result. */}
      <div role="tablist" aria-label={`${k.title} maker`} className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 lg:hidden print:hidden">
        {(["edit", "preview"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn("min-h-10 rounded-lg text-sm font-medium transition-colors", view === v ? "bg-surface text-ink shadow-soft-sm" : "text-ink-soft")}
          >
            {v === "edit" ? "Fill in" : k.preview}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <form
          onSubmit={(e) => e.preventDefault()}
          className={cn("space-y-5 print:hidden", view === "preview" && "hidden lg:block")}
          aria-label={`${k.title} details`}
        >
          <Section title="You" icon="building">
            <Field label="Business name">
              {(id) => <input id={id} className={inputClasses} value={draft.from.name} maxLength={200} autoComplete="organization" placeholder="Your business" onChange={(e) => update((d) => ({ ...d, from: { ...d.from, name: e.target.value } }))} />}
            </Field>
            <Field label="Address, email, VAT and company number">
              {(id) => <textarea id={id} rows={4} className={cn(inputClasses, "py-3 leading-relaxed")} value={draft.from.details} maxLength={2000} placeholder={"Street 1, 1234 AB City\nhello@yourbusiness.com\nVAT number"} onChange={(e) => update((d) => ({ ...d, from: { ...d.from, details: e.target.value } }))} />}
            </Field>
          </Section>

          <Section title="Your customer" icon="customers">
            <Field label="Customer name">
              {(id) => <input id={id} className={inputClasses} value={draft.to.name} maxLength={200} placeholder="Customer or company" onChange={(e) => update((d) => ({ ...d, to: { ...d.to, name: e.target.value } }))} />}
            </Field>
            <Field label="Address">
              {(id) => <textarea id={id} rows={3} className={cn(inputClasses, "py-3 leading-relaxed")} value={draft.to.details} maxLength={2000} placeholder={"Street 10\n1234 CD City"} onChange={(e) => update((d) => ({ ...d, to: { ...d.to, details: e.target.value } }))} />}
            </Field>
          </Section>

          <Section title={k.title} icon="receipt">
            <div className="grid grid-cols-2 gap-3">
              <Field label={`${k.title} number`}>
                {(id) => <input id={id} className={inputClasses} value={draft.number} maxLength={40} onChange={(e) => update((d) => ({ ...d, number: e.target.value }))} />}
              </Field>
              <Field label="Currency">
                {(id) => (
                  <select id={id} className={inputClasses} value={draft.currency} onChange={(e) => update((d) => ({ ...d, currency: e.target.value }))}>
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                )}
              </Field>
              {k.kind === "invoice" ? (
                <Field label="Language on the invoice" className="col-span-2">
                  {(id) => (
                    <select id={id} className={inputClasses} value={draft.lang ?? "en"} onChange={(e) => update((d) => ({ ...d, lang: isPaperLang(e.target.value) && e.target.value !== "en" ? e.target.value : undefined }))}>
                      {PAPER_LANGS.map((l) => <option key={l} value={l}>{PAPER_LANG_NAMES[l]}</option>)}
                    </select>
                  )}
                </Field>
              ) : null}
              <Field label={k.firstDate}>
                {(id) => <input id={id} type="date" className={inputClasses} value={/^\d{4}-\d{2}-\d{2}$/.test(draft.issueDate) ? draft.issueDate : ""} onChange={(e) => update((d) => ({ ...d, issueDate: e.target.value }))} />}
              </Field>
              {k.secondDate ? (
              <Field label={k.secondDate}>
                {(id) => <input id={id} type="date" className={inputClasses} value={/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate) ? draft.dueDate : ""} onChange={(e) => update((d) => ({ ...d, dueDate: e.target.value }))} />}
              </Field>
              ) : null}
            </div>
          </Section>

          <Section title="What you did" icon="list">
            <ol className="space-y-3">
              {draft.lines.map((line, i) => {
                const c = inv.all[i];
                return (
                  <li key={line.id} className="rounded-xl border border-line bg-canvas/60 p-3">
                    <div className="flex items-start gap-2">
                      <Field label={`Line ${i + 1}`} className="flex-1">
                        {(id) => <textarea id={id} rows={2} className={cn(inputClasses, "min-h-0 py-2.5 leading-snug")} value={line.description} maxLength={500} placeholder="Work, product or hours" onChange={(e) => setLine(line.id, { description: e.target.value })} />}
                      </Field>
                      <button
                        type="button"
                        onClick={() => update((d) => ({ ...d, lines: d.lines.length > 1 ? d.lines.filter((l) => l.id !== line.id) : [emptyLine(line.vat)] }))}
                        className="mt-6 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-faint transition-colors hover:bg-brick-50 hover:text-brick-700"
                        aria-label={`Remove line ${i + 1}`}
                      >
                        <Icon name="trash" className="h-4.5 w-4.5" />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-[1fr_1.4fr_1fr] gap-2">
                      <Field label="Quantity">
                        {(id) => <input id={id} inputMode="decimal" className={inputClasses} value={line.quantity} maxLength={20} aria-invalid={line.quantity.trim() !== "" && !c?.quantity ? true : undefined} onChange={(e) => setLine(line.id, { quantity: e.target.value })} />}
                      </Field>
                      <Field label="Price each">
                        {(id) => <input id={id} inputMode="decimal" className={inputClasses} value={line.price} maxLength={30} placeholder="0.00" aria-invalid={line.price.trim() !== "" && c?.priceMinor === null ? true : undefined} onChange={(e) => setLine(line.id, { price: e.target.value })} />}
                      </Field>
                      <Field label="VAT %">
                        {(id) => <input id={id} inputMode="decimal" className={inputClasses} value={line.vat} maxLength={10} placeholder="0" aria-invalid={c?.vatBp === null ? true : undefined} onChange={(e) => setLine(line.id, { vat: e.target.value })} />}
                      </Field>
                    </div>
                  </li>
                );
              })}
            </ol>
            {draft.lines.length < 60 ? (
              <button
                type="button"
                onClick={() => update((d) => ({ ...d, lines: [...d.lines, emptyLine(d.lines[d.lines.length - 1]?.vat ?? "")] }))}
                className={buttonClasses("secondary", "md", "w-full")}
              >
                <Icon name="plus" className="h-4 w-4" /> Add a line
              </button>
            ) : null}
          </Section>

          <Section title={k.notesSection} icon="card">
            <Field label={k.notesLabel} hint={k.notesHint}>
              {(id) => <textarea id={id} rows={4} className={cn(inputClasses, "py-3 leading-relaxed")} value={draft.notes} maxLength={2000} placeholder={k.notesPlaceholder} onChange={(e) => update((d) => ({ ...d, notes: e.target.value }))} />}
            </Field>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface px-3.5 py-3">
              <input type="checkbox" checked={draft.badge} onChange={(e) => update((d) => ({ ...d, badge: e.target.checked }))} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
              <span className="text-sm">
                <span className="block font-medium">Show &ldquo;Made with Meridian&rdquo; at the bottom</span>
                <span className="block text-xs text-ink-soft">Optional. It helps us keep this free.</span>
              </span>
            </label>
          </Section>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={newInvoice} className={buttonClasses("secondary", "md")}>
              <Icon name="repeat" className="h-4 w-4" /> {k.next}
            </button>
            <button type="button" onClick={clearAll} className={buttonClasses("ghost", "md")}>
              Clear everything
            </button>
          </div>
        </form>

        <div className={cn("space-y-4 lg:sticky lg:top-6", view === "edit" && "hidden lg:block", "print:block")}>
          <InvoicePaper draft={draft} siteHost={siteHost} kind={k.kind} />
          <div className="hidden flex-wrap items-center gap-3 lg:flex print:hidden">
            <button type="button" onClick={download} className={buttonClasses("signal", "md")}>
              <Icon name="download" className="h-4 w-4" /> Download PDF
            </button>
            <p className="text-xs text-ink-soft">Pick &ldquo;Save as PDF&rdquo; in the print screen.</p>
          </div>
          <SaveNote k={k} />
        </div>
      </div>

      {/* Phones: the total and the download button stay in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden print:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-ink-soft">Total</p>
            <p className="truncate font-display text-xl tabular-nums">{total}</p>
          </div>
          <button type="button" onClick={download} className={buttonClasses("signal", "md")}>
            <Icon name="download" className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}

function SaveNote({ k }: { k: KindText }) {
  return (
    <div className="space-y-3 print:hidden">
      <p className="flex items-start gap-2 text-xs text-ink-soft">
        <Icon name="lock" className="mt-px h-3.5 w-3.5 shrink-0" />
        Saved on this device only. Nothing you type here is sent to us.
      </p>
      <div className="rounded-2xl bg-chrome p-5 text-chrome-ink">
        <p className="font-display text-lg leading-snug">{k.pitchTitle}</p>
        <p className="mt-1 text-sm text-chrome-soft">
          {k.pitchBody}
        </p>
        <Link href="/register" className={buttonClasses("onDark", "md", "mt-4")}>
          Start free <Icon name="arrowRight" className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: "building" | "customers" | "receipt" | "list" | "card"; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <legend className="sr-only">{title}</legend>
      <p aria-hidden className="flex items-center gap-2 font-display text-lg">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-muted text-ink-soft"><Icon name={icon} className="h-4 w-4" /></span>
        {title}
      </p>
      {children}
    </fieldset>
  );
}

function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-ink">{label}</label>
      {children(id)}
      {hint ? <p className="text-xs text-ink-soft">{hint}</p> : null}
    </div>
  );
}
