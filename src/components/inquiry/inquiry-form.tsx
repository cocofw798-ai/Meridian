"use client";

import { ActionForm, SubmitButton, TextAreaField, TextField, useFormResult } from "@/components/ui/action-form";
import { Icon } from "@/components/icons";
import { submitInquiry } from "@/modules/inquiry-forms/actions";

function Body({ publicKey }: { publicKey: string }) {
  const state = useFormResult();
  if (state.status === "success") {
    return (
      <div className="py-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-brand-700">
          <Icon name="check" className="h-7 w-7" />
        </span>
        <p className="mt-4 text-lg font-semibold">Thanks, your message was sent.</p>
        <p className="mt-1 text-sm text-ink-soft">They&apos;ll get back to you as soon as they can.</p>
      </div>
    );
  }
  return (
    <>
      <input type="hidden" name="key" value={publicKey} />
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <TextField name="name" label="Your name" autoComplete="name" required maxLength={200} />
      <TextField name="email" label="Email" type="email" inputMode="email" autoComplete="email" maxLength={254} />
      <TextField name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} hint="Email or phone, whichever you prefer." />
      <TextField name="company" label="Company (optional)" autoComplete="organization" maxLength={200} />
      <TextAreaField name="message" label="How can they help?" maxLength={5000} rows={5} />
      <SubmitButton className="w-full" pendingLabel="Sending…">
        Send message
      </SubmitButton>
    </>
  );
}

export function PublicInquiryForm({ publicKey }: { publicKey: string }) {
  return (
    <ActionForm action={submitInquiry} hideSuccess className="relative">
      <Body publicKey={publicKey} />
    </ActionForm>
  );
}
