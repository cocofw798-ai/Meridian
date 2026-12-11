"use client";

import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { cn } from "@/lib/cn";
import { sendFeedback } from "@/modules/feedback/actions";
import { T } from "@/components/i18n/lang-provider";

/** "Send feedback": a small window with one text box. */
export function FeedbackButton({ organizationId, variant = "link" }: { organizationId?: string; variant?: "link" | "card" }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={cn(
          variant === "card"
            ? "lift flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left shadow-card"
            : "group flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-muted hover:text-ink",
        )}
      >
        {variant === "card" ? (
          <>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="sparkles" /></span>
            <span className="flex-1">
              <span className="block font-medium"><T>Send feedback</T></span>
              <span className="block text-sm text-ink-soft"><T>Something missing or annoying? Tell us.</T></span>
            </span>
            <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
          </>
        ) : (
          <>
            <Icon name="sparkles" className="h-[18px] w-[18px] text-ink-faint group-hover:text-ink-soft" />
            <span className="flex-1 text-left"><T>Send feedback</T></span>
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="feedback-title"
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-soft-lg backdrop:bg-zinc-950/40 backdrop:backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="feedback-title" className="text-lg font-semibold"><T>Send feedback</T></h2>
              <p className="mt-1 text-sm text-ink-soft"><T>What should we fix, add or make easier? The founder reads every message.</T></p>
            </div>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-soft hover:bg-muted">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
          <ActionForm action={sendFeedback} className="mt-4">
            <input type="hidden" name="page" value={pathname} />
            {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
            <TextAreaField name="message" label="Your message" rows={5} maxLength={2000} required />
            <SubmitButton pendingLabel="Sending…"><T>Send</T></SubmitButton>
          </ActionForm>
        </div>
      </dialog>
    </>
  );
}
