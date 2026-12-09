import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Warm backdrop for pages customers open: a dark band with rolling hills behind the document. */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden bg-chrome print:hidden">
        <div className="bg-grid absolute inset-0" />
        <div className="animate-rise absolute top-8 right-[12%] hidden h-20 w-20 sm:block rounded-full bg-saffron-400/90" />
        <svg viewBox="0 0 400 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-20 w-full">
          <path d="M0 40 C 60 15, 120 25, 190 38 S 330 20, 400 28 V80 H0Z" fill="#c25b36" opacity=".85" />
          <path d="M0 58 C 80 38, 150 56, 230 50 S 350 42, 400 48 V80 H0Z" fill="#4a6b37" />
        </svg>
      </div>
      <main className="px-4 pt-10 pb-12">
        {children}
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-ink-faint print:hidden">
          Sent with <Logo className="text-sm" />
        </p>
      </main>
    </div>
  );
}

/** The business's initial in a little arch, as a stand-in for a logo. */
export function Monogram({ name }: { name: string }) {
  return (
    <span aria-hidden className="arch-sm grid h-14 w-12 shrink-0 place-items-center bg-saffron-400 font-display text-2xl font-semibold text-saffron-900 shadow-raised print:hidden">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
