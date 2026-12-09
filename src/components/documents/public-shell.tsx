import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Backdrop for pages customers open. */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <main className="px-4 pt-8 pb-12 sm:pt-14">
        {children}
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-ink-faint print:hidden">
          Sent with <Logo className="text-sm" />
        </p>
      </main>
    </div>
  );
}

/** The business's initial, as a stand-in for a logo. */
export function Monogram({ name }: { name: string }) {
  return (
    <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink font-display text-2xl text-white print:hidden">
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
