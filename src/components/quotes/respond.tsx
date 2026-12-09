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

/** Accept / decline, each with a confirmation step so nobody answers by accident. */
export function RespondToQuote({ publicKey, totalLabel }: { publicKey: string; totalLabel: string }) {
  const [state, action] = useActionState(respondToQuote, idleState);
  const [step, setStep] = useState<"choose" | "accept" | "decline">("choose");

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="key" value={publicKey} />
      {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {step === "choose" ? (
        <>
          <button type="button" onClick={() => setStep("accept")} className={buttonClasses("accent", "md", "min-h-14 w-full text-base")}>
            <Icon name="check" className="h-5 w-5" strokeWidth={2.25} /> Accept quote
          </button>
          <button type="button" onClick={() => setStep("decline")} className={buttonClasses("ghost", "md", "w-full")}>
            Decline
          </button>
        </>
      ) : step === "accept" ? (
        <div className="animate-enter-scale space-y-2 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200">
          <p className="text-sm text-brand-900">
            You&apos;re accepting this quote for <strong>{totalLabel}</strong>. Your answer goes straight to the business.
          </p>
          <Submit answer="accept" label="Yes, accept" className={buttonClasses("primary", "md", "min-h-12 w-full")} />
          <button type="button" onClick={() => setStep("choose")} className={buttonClasses("ghost", "sm", "w-full")}>Go back</button>
        </div>
      ) : (
        <div className="animate-enter-scale space-y-2 rounded-2xl bg-muted p-4 ring-1 ring-line">
          <p className="text-sm text-ink-soft">Decline this quote? You can still contact the business if you change your mind.</p>
          <Submit answer="decline" label="Yes, decline" className={buttonClasses("danger", "md", "w-full")} />
          <button type="button" onClick={() => setStep("choose")} className={buttonClasses("ghost", "sm", "w-full")}>Go back</button>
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
