"use client";

import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { ASK_TEXTS, type AskTexts } from "@/lib/i18n/texts";
import { askAboutQuote, replyToQuote } from "@/modules/quotes/actions";

/** On the quote link: the customer asks a question or for a change. */
export function AskForm({
  publicKey,
  businessName,
  lang = "en",
  texts: x = ASK_TEXTS,
}: {
  publicKey: string;
  businessName: string;
  lang?: string;
  texts?: AskTexts;
}) {
  return (
    <ActionForm action={askAboutQuote} className="space-y-3">
      <input type="hidden" name="key" value={publicKey} />
      <input type="hidden" name="lang" value={lang} />
      <TextAreaField
        name="body"
        label={x.label.replace("{business}", businessName)}
        placeholder={x.placeholder}
        rows={3}
        maxLength={2000}
        required
      />
      <SubmitButton variant="secondary" pendingLabel={x.sending} className="w-full sm:w-auto">
        {x.send}
      </SubmitButton>
    </ActionForm>
  );
}

/** In the app: the business answers on the quote. */
export function ReplyForm({ orgId, quoteId, customerName }: { orgId: string; quoteId: string; customerName: string }) {
  return (
    <ActionForm action={replyToQuote} className="space-y-3">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="quoteId" value={quoteId} />
      <TextAreaField
        name="body"
        label="Your reply"
        hint={`${customerName} sees it when they open the quote link.`}
        rows={3}
        maxLength={2000}
        required
      />
      <SubmitButton pendingLabel="Posting…" className="w-full sm:w-auto">
        <T>Post reply</T>
      </SubmitButton>
    </ActionForm>
  );
}
