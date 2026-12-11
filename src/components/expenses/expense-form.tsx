"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { ActionForm, SelectField, SubmitButton, TextAreaField, TextField, useFormResult } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/cn";
import { formatPercent, minorToInput, parseMoney } from "@/lib/money";
import { EXPENSE_CATEGORIES, RECEIPT_MAX_LENGTH } from "@/modules/expenses/categories";

/** Receipts need to stay readable: try large first, then smaller until it fits. */
const ATTEMPTS: [maxSide: number, quality: number][] = [
  [1600, 0.72],
  [1400, 0.68],
  [1200, 0.62],
  [1000, 0.58],
  [800, 0.55],
  [640, 0.5],
];

/**
 * Shrinks a photo in the browser so it fits what the database accepts.
 * Re-drawing it also drops everything that isn't pixels (location data).
 */
async function shrinkReceipt(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("not an image");
  if (file.size > 30 * 1024 * 1024) throw new Error("too large");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth || 1000;
    const height = img.naturalHeight || 1000;
    for (const [maxSide, quality] of ATTEMPTS) {
      const scale = Math.min(1, maxSide / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL("image/webp", quality);
      // Browsers that cannot write WebP hand back PNG: use JPEG instead.
      if (!data.startsWith("data:image/webp")) data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= RECEIPT_MAX_LENGTH - 1000) return data;
    }
    throw new Error("too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

export type ExpenseDefaults = {
  spentOn: string;
  supplier: string;
  description: string;
  category: string;
  amount: string;
  tax: string;
};

export function ExpenseForm({
  action,
  orgId,
  expenseId,
  currency,
  taxRates,
  suppliers,
  defaults,
  receipt,
  today,
  submitLabel,
  cancelHref,
}: {
  action: Action;
  orgId: string;
  expenseId?: string;
  currency: string;
  /** Tax rates in basis points for the quick VAT buttons. */
  taxRates: number[];
  /** Earlier suppliers, suggested while typing. */
  suppliers: string[];
  defaults: ExpenseDefaults;
  /** The stored receipt photo when editing. */
  receipt: string | null;
  today: string;
  submitLabel: string;
  cancelHref?: string;
}) {
  const listId = useId();
  return (
    <ActionForm action={action} hideSuccess={!expenseId}>
      <input type="hidden" name="organizationId" value={orgId} />
      {expenseId ? <input type="hidden" name="expenseId" value={expenseId} /> : null}

      <ReceiptPicker stored={receipt} />

      <AmountAndTax currency={currency} taxRates={taxRates} defaults={defaults} />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="supplier"
          label="Paid to"
          placeholder="Shop or supplier"
          autoComplete="off"
          list={suppliers.length ? listId : undefined}
          defaultValue={defaults.supplier}
          maxLength={200}
          required
        />
        <TextField name="spentOn" label="Date" type="date" max={today} defaultValue={defaults.spentOn} required />
      </div>
      {suppliers.length ? (
        <datalist id={listId}>
          {suppliers.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      ) : null}

      <SelectField
        name="category"
        label="Category"
        defaultValue={defaults.category}
        options={EXPENSE_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
      />
      <TextAreaField name="description" label="Note (optional)" placeholder="What it was for, or which job" rows={2} defaultValue={defaults.description} maxLength={500} />

      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
        {cancelHref ? (
          <ButtonLink href={cancelHref} variant="ghost">
            Cancel
          </ButtonLink>
        ) : null}
      </div>
    </ActionForm>
  );
}

/**
 * The photo lives in this component's state, not in the form's echoed
 * values, so a mistake in another field never throws the photo away.
 */
function ReceiptPicker({ stored }: { stored: string | null }) {
  // "keep" = leave the stored photo as it is; "" = no photo; else a new photo.
  const [value, setValue] = useState(stored ? "keep" : "");
  const [problem, setProblem] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const shown = value === "keep" ? stored : value || null;

  async function pick(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setReading(true);
    try {
      setValue(await shrinkReceipt(file));
    } catch {
      setProblem("That photo could not be used. Try another one.");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  }

  const picker = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="sr-only"
      onChange={(e) => void pick(e.target.files?.[0])}
    />
  );

  return (
    <div className="space-y-2">
      <input type="hidden" name="receipt" value={value} />
      <span className="block text-[13px] font-medium text-ink">Receipt photo</span>
      {problem ? <Alert tone="error">{problem}</Alert> : null}
      {shown ? (
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt="Receipt" className="h-28 w-24 shrink-0 rounded-xl border border-line bg-white object-cover" />
          <div className="flex flex-wrap gap-2">
            <label className={buttonClasses("secondary", "sm", "cursor-pointer")}>
              <Icon name="image" className="h-4 w-4" />
              {reading ? "Reading…" : "Change photo"}
              {picker}
            </label>
            <button type="button" onClick={() => setValue("")} className={buttonClasses("ghost", "sm", "text-ink-soft")}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label
          className={cn(
            "flex min-h-24 cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-line bg-muted/40 px-4 py-4 transition-colors hover:border-brand-500/60 hover:bg-brand-50/40",
            reading && "opacity-70",
          )}
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface text-brand-700 shadow-soft-sm ring-1 ring-line">
            <Icon name="image" className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink">{reading ? "Reading the photo…" : "Snap or pick the receipt"}</span>
            <span className="block text-xs text-ink-soft">Kept with the expense, for your accountant and the tax office.</span>
          </span>
          {picker}
        </label>
      )}
    </div>
  );
}

/** What was paid, and how much of it was VAT, with one-tap rates. */
function AmountAndTax({ currency, taxRates, defaults }: { currency: string; taxRates: number[]; defaults: ExpenseDefaults }) {
  const state = useFormResult();
  // Start from the echoed values after an error, otherwise from the defaults.
  const startAmount = state.values?.amount ?? defaults.amount;
  const startTax = state.values?.tax ?? defaults.tax;
  const [seen, setSeen] = useState(state);
  const [amount, setAmount] = useState(startAmount);
  const [tax, setTax] = useState(startTax);
  const [rate, setRate] = useState<number | null>(null);
  if (seen !== state) {
    setSeen(state);
    if (state.values) {
      setAmount(state.values.amount ?? "");
      setTax(state.values.tax ?? "");
    }
  }

  const taxFor = (total: string, bp: number) => {
    const minor = parseMoney(total, currency);
    if (!minor || minor <= 0) return null;
    return minorToInput(Math.round((minor * bp) / (10000 + bp)), currency);
  };

  function chooseRate(bp: number) {
    setRate(bp);
    if (bp === 0) return setTax("");
    const t = taxFor(amount, bp);
    if (t !== null) setTax(t);
  }

  const amountErrors = state.fieldErrors?.amount;
  const taxErrors = state.fieldErrors?.tax;
  const field =
    "block w-full min-h-12 rounded-xl border border-line bg-surface px-3.5 text-base text-ink shadow-[inset_0_1px_2px_rgb(9_9_11/0.04)] sm:min-h-11 sm:text-sm " +
    "transition-[border-color,box-shadow] duration-200 placeholder:text-ink-faint hover:border-ink/20 " +
    "focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none " +
    "aria-invalid:border-brick-500";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor="expense-amount" className="block text-[13px] font-medium text-ink">
          Total paid ({currency})
        </label>
        <input
          id="expense-amount"
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            if (rate) {
              const t = taxFor(e.target.value, rate);
              setTax(t ?? "");
            }
          }}
          aria-invalid={amountErrors?.length ? true : undefined}
          aria-describedby={amountErrors?.length ? "expense-amount-error" : undefined}
          className={cn(field, "text-lg font-semibold tabular-nums sm:text-base")}
        />
        {amountErrors?.length ? (
          <p id="expense-amount-error" className="text-sm text-red-700">
            {amountErrors[0]}
          </p>
        ) : (
          <p className="text-xs text-ink-soft">The receipt total, VAT included.</p>
        )}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="expense-tax" className="block text-[13px] font-medium text-ink">
          VAT in that
        </label>
        <input
          id="expense-tax"
          name="tax"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={tax}
          onChange={(e) => {
            setTax(e.target.value);
            setRate(null);
          }}
          aria-invalid={taxErrors?.length ? true : undefined}
          aria-describedby={taxErrors?.length ? "expense-tax-error" : undefined}
          className={cn(field, "tabular-nums")}
        />
        {taxErrors?.length ? (
          <p id="expense-tax-error" className="text-sm text-red-700">
            {taxErrors[0]}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="VAT rate">
          {[...taxRates, 0].map((bp) => (
            <button
              key={bp}
              type="button"
              onClick={() => chooseRate(bp)}
              aria-pressed={rate === bp}
              className={cn(
                "min-h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                rate === bp ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink-soft hover:border-ink/20 hover:text-ink",
              )}
            >
              {bp === 0 ? "No VAT" : formatPercent(bp)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
