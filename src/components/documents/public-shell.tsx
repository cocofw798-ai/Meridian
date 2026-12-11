import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Backdrop for pages customers open. The page puts <SentWith> at the end, in the customer's language. */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <main className="doc px-4 pt-8 pb-12 sm:pt-14 print:p-0">{children}</main>
    </div>
  );
}

/** "Sent with Meridian" under the document: a link, so customers who run a business can find it too. */
export function SentWith({ label = "Sent with" }: { label?: string }) {
  return (
    <p className="mt-8 flex justify-center print:hidden">
      <Link
        href="/"
        title="Quotes and invoices for small businesses"
        className="flex min-h-11 items-center gap-2 rounded-full px-3 text-xs text-ink-faint transition-colors hover:bg-muted hover:text-ink-soft"
      >
        {label} <Logo className="text-sm" />
      </Link>
    </p>
  );
}

/** The business's initial, as a stand-in for a logo. */
export function Monogram({ name }: { name: string }) {
  return (
    <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink font-display text-2xl text-surface print:hidden">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** The business's logo when it has one, otherwise its initial. */
export function BusinessMark({ name, logo }: { name: string; logo: string | null }) {
  if (!logo) return <Monogram name={name} />;
  return (
    <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white p-1 sm:h-16 sm:w-16">
      {/* An inline data URL the browser resized on upload; nothing to optimize. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt={`${name} logo`} className="max-h-full max-w-full object-contain" />
    </span>
  );
}
