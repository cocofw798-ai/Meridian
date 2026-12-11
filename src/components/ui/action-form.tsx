"use client";

import { createContext, useActionState, useContext, useId, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { idleState, type ActionState } from "@/lib/action-state";
import { useT } from "@/components/i18n/lang-provider";
import { tx } from "@/components/i18n/tx";
import { cn } from "@/lib/cn";
import { Alert } from "./alert";
import { buttonClasses } from "./button";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const FormStateContext = createContext<ActionState>(idleState);

/**
 * A form wired to a Server Action. Child fields read the action's result
 * (field errors, previous values) from context, so pages stay declarative.
 */
export function ActionForm({
  action,
  children,
  className,
  hideSuccess,
  successSlot,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  hideSuccess?: boolean;
  successSlot?: (state: ActionState) => ReactNode;
}) {
  const [state, formAction] = useActionState(action, idleState);
  return (
    <FormStateContext.Provider value={state}>
      <form action={formAction} className={cn("space-y-4", className)} noValidate>
        {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        {state.status === "success" && state.message && !hideSuccess ? (
          <Alert tone="success">{state.message}</Alert>
        ) : null}
        {state.status === "success" && successSlot ? successSlot(state) : null}
        {children}
      </form>
    </FormStateContext.Provider>
  );
}

export function useFormResult() {
  return useContext(FormStateContext);
}

export const inputClasses =
  "block w-full min-h-12 rounded-xl border border-line bg-surface px-3.5 text-base text-ink shadow-[inset_0_1px_2px_rgb(9_9_11/0.04)] sm:min-h-11 sm:text-sm " +
  "transition-[border-color,box-shadow] duration-200 placeholder:text-ink-faint hover:border-ink/20 " +
  "focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none " +
  "aria-invalid:border-brick-500 aria-invalid:focus:shadow-[0_0_0_4px_rgb(239_68_68/0.15)] disabled:bg-muted disabled:text-ink-soft";

function FieldShell({
  id,
  label,
  hint,
  errors,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-ink">
        {t(label)}
      </label>
      {children}
      {errors?.length ? (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {t(errors[0])}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-soft">
          {t(hint)}
        </p>
      ) : null}
    </div>
  );
}

export function TextAreaField({
  name,
  label,
  hint,
  defaultValue,
  ...props
}: Omit<ComponentProps<"textarea">, "name" | "defaultValue"> & {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null;
}) {
  const state = useFormResult();
  const id = useId();
  const t = useT();
  const errors = state.fieldErrors?.[name];
  const value = state.values?.[name] ?? defaultValue ?? "";
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <textarea
        key={`${name}-${state.values?.[name] ?? ""}`}
        id={id}
        name={name}
        defaultValue={value}
        rows={4}
        aria-invalid={errors?.length ? true : undefined}
        className={cn(inputClasses, "py-3 leading-relaxed")}
        {...props}
        placeholder={typeof props.placeholder === "string" ? t(props.placeholder) : undefined}
      />
    </FieldShell>
  );
}

export function TextField({
  name,
  label,
  hint,
  defaultValue,
  ...props
}: Omit<ComponentProps<"input">, "name" | "defaultValue"> & {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null;
}) {
  const state = useFormResult();
  const id = useId();
  const t = useT();
  const errors = state.fieldErrors?.[name];
  const value = state.values?.[name] ?? defaultValue ?? "";
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <input
        // Re-key on each result so the input shows the echoed value.
        key={`${name}-${state.values?.[name] ?? ""}`}
        id={id}
        name={name}
        defaultValue={value}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={inputClasses}
        {...props}
        placeholder={typeof props.placeholder === "string" ? t(props.placeholder) : undefined}
      />
    </FieldShell>
  );
}

export function SelectField({
  name,
  label,
  hint,
  defaultValue,
  options,
  ...props
}: Omit<ComponentProps<"select">, "name" | "defaultValue"> & {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string;
  options: Array<{ value: string; label: string }>;
}) {
  const state = useFormResult();
  const id = useId();
  const t = useT();
  const errors = state.fieldErrors?.[name];
  const value = state.values?.[name] ?? defaultValue;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      <select
        key={`${name}-${state.values?.[name] ?? ""}`}
        id={id}
        name={name}
        defaultValue={value}
        aria-invalid={errors?.length ? true : undefined}
        className={cn(inputClasses, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%238d939a%22 stroke-width=%222%22><path d=%22m7 10 5 5 5-5%22/></svg>')] bg-[length:18px] bg-[right_12px_center] bg-no-repeat pr-10")}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {t(o.label)}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

/** A checkbox that keeps its state when the form comes back with an error. */
export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
}) {
  const state = useFormResult();
  const id = useId();
  const t = useT();
  // After an error the echoed values say whether it was ticked (absent = not ticked).
  const checked = state.values ? state.values[name] === "on" : Boolean(defaultChecked);
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 transition-colors hover:bg-muted/50">
      <input
        key={`${name}-${String(checked)}`}
        id={id}
        type="checkbox"
        name={name}
        defaultChecked={checked}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-brand-600"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{t(label)}</span>
        {hint ? <span className="mt-0.5 block text-xs text-ink-soft">{t(hint)}</span> : null}
      </span>
    </label>
  );
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  className,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "accent" | "signal" | "onDark" | "glass";
  size?: "md" | "sm";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses(variant, size, className)}>
      {pending ? t(pendingLabel ?? "Saving…") : tx(children)}
    </button>
  );
}

/** Inline result for small forms (role selects, revoke buttons). */
export function InlineFormMessage() {
  const state = useFormResult();
  const t = useT();
  if (state.status !== "error" || !state.message) return null;
  return <p className="text-sm text-red-700">{t(state.message)}</p>;
}
