import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Backdrop for pages customers open: a dark band behind the document. */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <div aria-hidden className="hero-panel absolute inset-x-0 top-0 -z-10 h-64 bg-chrome print:hidden" />
      <main className="public-doc px-4 pt-10 pb-12">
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
    <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface font-display text-2xl text-ink print:hidden">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
