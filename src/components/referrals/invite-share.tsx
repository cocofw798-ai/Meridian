"use client";

import { T } from "@/components/i18n/lang-provider";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { whatsappUrl } from "@/lib/whatsapp";

/** The business's invite link with copy, WhatsApp, email and the phone's share sheet. */
export function InviteShare({ url, message }: { url: string; message: string }) {
  const [copied, setCopied] = useState(false);
  const mail = `mailto:?subject=${encodeURIComponent("Try Meridian")}&body=${encodeURIComponent(message)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Try Meridian", text: message });
      } catch {
        /* cancelled */
      }
    } else {
      await copy();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl bg-muted p-1.5 pl-3 ring-1 ring-line">
        <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">{url.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={copy} className={buttonClasses("primary", "sm", "min-w-20")}>
          {copied ? (
            <>
              <Icon name="check" className="h-4 w-4 animate-pop" /> <T>Copied</T>
            </>
          ) : (
            "Copy"
          )}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <a href={whatsappUrl(null, message)} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name="message" className="h-5 w-5 text-brand-600" /> <T>WhatsApp</T>
        </a>
        <a href={mail} className={buttonClasses("secondary", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name="mail" className="h-5 w-5 text-brand-600" /> <T>Email</T>
        </a>
        <button type="button" onClick={share} className={buttonClasses("secondary", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name="share" className="h-5 w-5 text-brand-600" /> <T>More</T>
        </button>
      </div>
    </div>
  );
}
