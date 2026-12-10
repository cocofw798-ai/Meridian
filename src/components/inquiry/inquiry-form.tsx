"use client";

import { ActionForm, SubmitButton, TextAreaField, TextField, useFormResult } from "@/components/ui/action-form";
import { Icon } from "@/components/icons";
import { INQUIRY_TEXTS, type InquiryTexts } from "@/lib/i18n/texts";
import { submitInquiry } from "@/modules/inquiry-forms/actions";

function Body({ publicKey, lang, x }: { publicKey: string; lang: string; x: InquiryTexts }) {
  const state = useFormResult();
  if (state.status === "success") {
    return (
      <div className="py-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-brand-700">
          <Icon name="check" className="h-7 w-7" />
        </span>
        <p className="mt-4 text-lg font-semibold">{x.thanks}</p>
        <p className="mt-1 text-sm text-ink-soft">{x.soon}</p>
      </div>
    );
  }
  return (
    <>
      <input type="hidden" name="key" value={publicKey} />
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <TextField name="name" label={x.name} autoComplete="name" required maxLength={200} />
      <TextField name="email" label={x.email} type="email" inputMode="email" autoComplete="email" maxLength={254} />
      <TextField name="phone" label={x.phone} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} hint={x.phoneHint} />
      <TextField name="company" label={x.company} autoComplete="organization" maxLength={200} />
      <TextAreaField name="message" label={x.message} maxLength={5000} rows={5} />
      <SubmitButton className="w-full" pendingLabel={x.sending}>
        {x.send}
      </SubmitButton>
    </>
  );
}

export function PublicInquiryForm({
  publicKey,
  lang = "en",
  texts = INQUIRY_TEXTS,
}: {
  publicKey: string;
  /** Sent with the form so messages come back in the customer's language. */
  lang?: string;
  texts?: InquiryTexts;
}) {
  return (
    <ActionForm action={submitInquiry} hideSuccess className="relative">
      <Body publicKey={publicKey} lang={lang} x={texts} />
    </ActionForm>
  );
}
