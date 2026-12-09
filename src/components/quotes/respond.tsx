"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { idleState } from "@/lib/action-state";
import { respondToQuote } from "@/modules/quotes/actions";

function Submit({ answer, label, className }: { answer: "accept" | "decline"; label: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="answer" value={answer} disabled={pending} aria-busy={pending} className={className}>
      {pending ? "Sending…" : label}
    </button>
  );
}

const fieldClasses =
  "block w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-4 focus:outline-brand-500/15 aria-invalid:border-red-400";

/**
 * Accept / decline, each with a confirmation step so nobody answers by
 * accident. Accepting is signed with the customer's typed name.
 */
export function RespondToQuote({ publicKey, totalLabel, customerName }: { publicKey: string; totalLabel: string; customerName?: string }) {
  const [state, action] = useActionState(respondToQuote, idleState);
  const [step, setStep] = useState<"choose" | "accept" | "decline">("choose");
  const nameError = state.fieldErrors?.name?.[0];

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="key" value={publicKey} />
      {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {step === "choose" ? (
        <>
          <button type="button" data-demo-allow onClick={() => setStep("accept")} className={buttonClasses("accent", "md", "min-h-14 w-full text-base")}>
            <Icon name="check" className="h-5 w-5" strokeWidth={2.25} /> Accept quote
          </button>
          <button type="button" data-demo-allow onClick={() => setStep("decline")} className={buttonClasses("ghost", "md", "w-full")}>
            Decline
          </button>
        </>
      ) : step === "accept" ? (
        <div className="animate-enter-scale space-y-3 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200">
          <p className="text-sm text-brand-900">
            You&apos;re accepting this quote for <strong>{totalLabel}</strong>. Your answer goes straight to the business.
          </p>
          <label className="block" data-demo-allow>
            <span className="text-sm font-medium text-brand-900">Your full name, as your signature</span>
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
          <Submit answer="accept" label="Accept and sign" className={buttonClasses("primary", "md", "min-h-12 w-full")} />
          <button type="button" data-demo-allow onClick={() => setStep("choose")} className={buttonClasses("ghost", "sm", "w-full")}>Go back</button>
        </div>
      ) : (
        <div className="animate-enter-scale space-y-2 rounded-2xl bg-muted p-4 ring-1 ring-line">
          <p className="text-sm text-ink-soft">Decline this quote? You can still contact the business if you change your mind.</p>
          <label className="block" data-demo-allow>
            <span className="text-sm font-medium">Why? (optional)</span>
            <textarea
              name="reason"
              rows={2}
              maxLength={1000}
              defaultValue={state.values?.reason ?? ""}
              placeholder="For example: the price, the timing, or we went with someone else."
              className={`${fieldClasses} mt-1.5 py-2.5 leading-relaxed`}
            />
          </label>
          <Submit answer="decline" label="Yes, decline" className={buttonClasses("danger", "md", "w-full")} />
          <button type="button" data-demo-allow onClick={() => setStep("choose")} className={buttonClasses("ghost", "sm", "w-full")}>Go back</button>
        </div>
      )}
    </form>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClasses("ghost", "sm", "print:hidden")}>
      <Icon name="printer" className="h-4 w-4" /> Print or save as PDF
    </button>
  );
}
