import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink } from "@/components/ui/button";

export type LegalSection = { title: string; body: ReactNode };

/** Shared frame for the Terms and Privacy pages: numbered sections, plain language. */
export function LegalPage({ title, intro, updated, sections }: { title: string; intro: ReactNode; updated: string; sections: LegalSection[] }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b-2 border-ink bg-canvas">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
          <Link href="/" aria-label="Meridian home">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
            <ButtonLink href="/register" variant="signal" size="sm">Start free</ButtonLink>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-12 pb-24 sm:pt-16">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Last updated {updated}</p>
        <h1 className="mt-3 text-[44px] leading-[0.9] uppercase sm:text-7xl">{title}</h1>
        <div className="mt-6 max-w-2xl text-lg leading-relaxed">{intro}</div>
        <ol className="mt-12 space-y-10">
          {sections.map((s, i) => (
            <li key={s.title} id={s.title.toLowerCase().replace(/[^a-z]+/g, "-")} className="grid gap-3 border-t-2 border-ink pt-5 sm:grid-cols-[4.5rem_1fr]">
              <span className="font-mono text-sm text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="font-display text-2xl leading-tight uppercase">{s.title}</h2>
                <div className="legal mt-3 space-y-3 text-[15px] leading-relaxed text-ink-soft">{s.body}</div>
              </div>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </div>
  );
}
