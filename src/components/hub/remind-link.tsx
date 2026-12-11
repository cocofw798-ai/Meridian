"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { whatsappUrl } from "@/lib/whatsapp";
import { markReminded } from "@/modules/follow-ups/actions";
import { T } from "@/components/i18n/lang-provider";

/**
 * Opens WhatsApp with the reminder already written, and remembers the
 * reminder so this customer drops off "Your day" for a few days.
 */
export function RemindLink({
  orgId,
  kind,
  id,
  phone,
  message,
}: {
  orgId: string;
  kind: "quote" | "invoice";
  id: string;
  phone: string | null;
  message: string;
}) {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <span className="relative z-10 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-brand-700" role="status">
        <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /> <T>Reminded</T>
      </span>
    );
  }
  return (
    <a
      href={whatsappUrl(phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        setSent(true);
        void markReminded(orgId, kind, id).catch(() => undefined);
      }}
      className="relative z-10 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-200 transition-colors ring-inset hover:bg-brand-100"
    >
      <Icon name="message" className="h-3.5 w-3.5" /> <T>Remind</T>
    </a>
  );
}
