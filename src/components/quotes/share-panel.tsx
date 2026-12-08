"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";

/** Ways to get the quote link to the customer: copy, WhatsApp, email, share sheet. */
export function SharePanel({
  url,
  title,
  organizationName,
  customerName,
  email,
  phone,
}: {
  url: string;
  title: string;
  organizationName: string;
  customerName: string;
  email: string | null;
  phone: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const firstName = customerName.split(" ")[0];
  const message = `Hi ${firstName}, here is your quote for "${title}" from ${organizationName}. You can view and accept it here: ${url}`;
  const digits = phone?.replace(/[^\d]/g, "");
  const whatsapp = `https://wa.me/${digits ?? ""}?text=${encodeURIComponent(message)}`;
  const mail = `mailto:${email ?? ""}?subject=${encodeURIComponent(`Your quote: ${title}`)}&body=${encodeURIComponent(message)}`;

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
        await navigator.share({ title: `Quote: ${title}`, text: message, url });
      } catch {
        /* cancelled */
      }
    } else {
      await copy();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl bg-white/5 p-1.5 pl-3 ring-1 ring-white/10">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-chrome-soft">{url.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={copy} className={buttonClasses("accent", "sm", "min-w-20")}>
          {copied ? <><Icon name="check" className="h-4 w-4 animate-pop" /> Copied</> : "Copy"}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClasses("onDark", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name="message" className="h-5 w-5 text-brand-400" /> WhatsApp
        </a>
        <a href={mail} className={buttonClasses("onDark", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name="mail" className="h-5 w-5 text-brand-400" /> Email
        </a>
        <button type="button" onClick={share} className={buttonClasses("onDark", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name="share" className="h-5 w-5 text-brand-400" /> More
        </button>
      </div>
    </div>
  );
}
