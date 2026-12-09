"use client";

import { ActionForm, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { askAboutQuote, replyToQuote } from "@/modules/quotes/actions";

/** On the quote link: the customer asks a question or for a change. */
export function AskForm({ publicKey, businessName }: { publicKey: string; businessName: string }) {
  return (
    <ActionForm action={askAboutQuote} className="space-y-3">
      <input type="hidden" name="key" value={publicKey} />
      <TextAreaField
        name="body"
        label={`Message ${businessName}`}
        placeholder="Ask a question or for a change, for example a different start date."
        rows={3}
        maxLength={2000}
        required
      />
      <SubmitButton variant="secondary" pendingLabel="Sending…" className="w-full sm:w-auto">
        Send message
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
        Post reply
      </SubmitButton>
    </ActionForm>
  );
}
