"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { idleState } from "@/lib/action-state";
import { RESPOND_TEXTS, type RespondTexts } from "@/lib/i18n/texts";
import { respondToQuote } from "@/modules/quotes/actions";

function Submit({ answer, label, sending, className }: { answer: "accept" | "decline"; label: string; sending: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="answer" value={answer} disabled={pending} aria-busy={pending} className={className}>
      {pending ? sending : label}
    </button>
  );
}

const fieldClasses =
  "block w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-4 focus:outline-brand-500/15 aria-invalid:border-red-400";

/**
 * Accept / decline, each with a confirmation step so nobody answers by
 * accident. Accepting is signed with the customer's typed name.
 */
export function RespondToQuote({
  publicKey,
  totalLabel,
  customerName,
  lang = "en",
  texts: x = RESPOND_TEXTS,
  choices,
}: {
  publicKey: string;
  totalLabel: string;
  customerName?: string;
  /** The option and extras the customer picked, sent with the answer. */
  choices?: { package: number | null; extras: string[] };
  /** Sent with the answer so messages come back in the customer's language. */
  lang?: string;
  texts?: RespondTexts;
}) {
  const [state, action] = useActionState(respondToQuote, idleState);
  const [step, setStep] = useState<"choose" | "accept" | "decline">("choose");
  const nameError = state.fieldErrors?.name?.[0];
  const [beforeTotal, afterTotal = ""] = x.accepting.split("{total}");

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="key" value={publicKey} />
      <input type="hidden" name="lang" value={lang} />
      {choices ? (
        <>
          <input type="hidden" name="choices" value="1" />
          {choices.package ? <input type="hidden" name="package" value={choices.package} /> : null}
          {choices.extras.map((id) => (
            <input key={id} type="hidden" name="extra" value={id} />
          ))}
        </>
      ) : null}
      {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {step === "choose" ? (
        <>
          <button type="button" data-demo-allow onClick={() => setStep("accept")} className={buttonClasses("accent", "md", "min-h-14 w-full text-base")}>
            <Icon name="check" className="h-5 w-5" strokeWidth={2.25} /> {x.accept}
          </button>
          <button type="button" data-demo-allow onClick={() => setStep("decline")} className={buttonClasses("ghost", "md", "w-full")}>
            {x.decline}
          </button>
        </>
      ) : step === "accept" ? (
        <div className="animate-enter-scale space-y-3 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200">
          <p className="text-sm text-brand-900">
            {beforeTotal}
            <strong>{totalLabel}</strong>
            {afterTotal}
          </p>
          <label className="block" data-demo-allow>
            <span className="text-sm font-medium text-brand-900">{x.signature}</span>
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={120}
              defaultValue={state.values?.name ?? customerName ?? ""}
              aria-invalid={nameError ? true : undefined}
              className={`${fieldClasses} mt-1.5 min-h-12`}
            />
            {nameError ? <span className="mt-1 block text-sm text-red-700">{nameError}</span> : null}
          </label>
          <Submit answer="accept" label={x.acceptAndSign} sending={x.sending} className={buttonClasses("primary", "md", "min-h-12 w-full")} />
          <button type="button" data-demo-allow onClick={() => setStep("choose")} className={buttonClasses("ghost", "sm", "w-full")}>{x.goBack}</button>
        </div>
      ) : (
        <div className="animate-enter-scale space-y-2 rounded-2xl bg-muted p-4 ring-1 ring-line">
          <p className="text-sm text-ink-soft">{x.declineConfirm}</p>
          <label className="block" data-demo-allow>
            <span className="text-sm font-medium">{x.why}</span>
            <textarea
              name="reason"
              rows={2}
              maxLength={1000}
              defaultValue={state.values?.reason ?? ""}
              placeholder={x.whyPlaceholder}
              className={`${fieldClasses} mt-1.5 py-2.5 leading-relaxed`}
            />
          </label>
          <Submit answer="decline" label={x.yesDecline} sending={x.sending} className={buttonClasses("danger", "md", "w-full")} />
          <button type="button" data-demo-allow onClick={() => setStep("choose")} className={buttonClasses("ghost", "sm", "w-full")}>{x.goBack}</button>
        </div>
      )}
    </form>
  );
}

export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClasses("ghost", "sm", "print:hidden")}>
      <Icon name="printer" className="h-4 w-4" /> {label}
    </button>
  );
}
