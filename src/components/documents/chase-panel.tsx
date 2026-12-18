"use client";

import { useMemo, useState } from "react";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { LOCALES, type Locale } from "@/lib/i18n/public";
import { whatsappUrl } from "@/lib/whatsapp";
import { markReminded } from "@/modules/follow-ups/actions";
import { buildEmail, localeForTimeZone, withLang, type Kind } from "@/modules/sending/messages";

export type ChaseInput = {
  orgId: string;
  kind: "quote" | "invoice";
  id: string;
  /** INV-0004 for invoices. */
  label: string;
  title: string;
  /** Due date of an overdue invoice. */
  overdueSince: string | null;
  /** The customer's page the message links to. */
  url: string;
  business: string;
  customerName: string;
  email: string | null;
  phone: string | null;
  timeZone: string;
};

/**
 * "Chase it": a polite reminder already written in the customer's language,
 * ready to send by WhatsApp or email (or to copy). Using it remembers the
 * reminder, so "Your day" leaves the customer alone for a few days.
 */
export function ChasePanel({ c, demo = false }: { c: ChaseInput; demo?: boolean }) {
  const [lang, setLang] = useState<Locale>(() => localeForTimeZone(c.timeZone));
  const [edited, setEdited] = useState<string | null>(null);
  const [done, setDone] = useState<null | "whatsapp" | "email" | "copy">(null);

  const mail = useMemo(() => {
    const kind: Kind =
      c.kind === "invoice"
        ? { type: "invoice", label: c.label, title: c.title, overdueSince: c.overdueSince }
        : { type: "quote", title: c.title, reminder: true };
    return buildEmail({ kind, business: c.business, customerName: c.customerName, url: withLang(c.url, lang), timeZone: c.timeZone, locale: lang });
  }, [c, lang]);
  const text = edited ?? mail.text;

  function used(how: "whatsapp" | "email" | "copy") {
    setDone(how);
    if (!demo) void markReminded(c.orgId, c.kind, c.id).catch(() => undefined);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      used("copy");
    } catch {
      /* clipboard blocked: the text stays on screen to copy by hand */
    }
  }

  return (
    <div className="space-y-3" data-demo-allow>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-chrome-soft uppercase"><T>Your message</T></p>
        <div role="radiogroup" aria-label="Language of the message" className="flex gap-0.5 rounded-lg bg-white/5 p-0.5 ring-1 ring-white/10">
          {LOCALES.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => {
                setLang(l);
                setEdited(null);
              }}
              className={cn(
                "min-h-7 rounded-md px-2 text-[11px] font-semibold uppercase transition-colors",
                lang === l ? "bg-white text-zinc-950" : "text-chrome-soft hover:text-white",
              )}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <textarea
        value={text}
        onChange={(e) => setEdited(e.target.value)}
        rows={7}
        aria-label="Reminder text"
        className="w-full resize-y rounded-xl border border-white/10 bg-white/5 p-3 text-sm leading-relaxed text-white outline-none focus:border-white/30"
      />
      <div className="grid grid-cols-3 gap-2">
        <a
          href={whatsappUrl(c.phone, text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => used("whatsapp")}
          className={buttonClasses("onDark", "md", "flex-col gap-1 py-2 text-xs")}
        >
          <Icon name="message" className="h-5 w-5 text-brand-500" /> <T>WhatsApp</T>
        </a>
        <a
          href={`mailto:${c.email ?? ""}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(text)}`}
          onClick={() => used("email")}
          className={buttonClasses("glass", "md", "flex-col gap-1 py-2 text-xs")}
        >
          <Icon name="mail" className="h-5 w-5 text-brand-300" /> <T>Email</T>
        </a>
        <button type="button" onClick={copy} className={buttonClasses("glass", "md", "flex-col gap-1 py-2 text-xs")}>
          <Icon name={done === "copy" ? "check" : "link"} className="h-5 w-5 text-brand-300" /> {done === "copy" ? <T>Copied</T> : <T>Copy</T>}
        </button>
      </div>
      {done ? (
        <p role="status" className="flex items-center gap-1.5 text-xs text-chrome-soft">
          <Icon name="check" className="h-3.5 w-3.5 text-emerald-400" />
          <T>{"Marked as reminded. We'll leave them alone on Your day for a few days."}</T>
        </p>
      ) : null}
    </div>
  );
}

/** "Chase it" folded away under a document's share panel; opens to the ready reminder. */
export function ChaseDetails({ c, open = false }: { c: ChaseInput; open?: boolean }) {
  return (
    <details open={open} className="group mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/5 p-3 open:pb-4">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-amber-200 [&::-webkit-details-marker]:hidden">
        <Icon name="zap" className="h-4 w-4" /> <T>Chase it</T>
        <span className="ml-auto text-xs font-normal text-chrome-soft group-open:hidden"><T>A polite reminder, ready to send</T></span>
      </summary>
      <div className="mt-3">
        <ChasePanel c={c} />
      </div>
    </details>
  );
}
