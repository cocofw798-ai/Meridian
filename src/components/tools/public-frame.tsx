import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink } from "@/components/ui/button";

/** Header and footer for the free tools and the invoice templates. Neither prints. */
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh print:min-h-0">
      <header className="border-b border-line bg-canvas print:hidden">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-5">
          <Link href="/" aria-label="Meridian home" className="mr-auto">
            <Logo />
          </Link>
          <Link href="/templates" className="hidden min-h-9 items-center rounded-lg px-3 text-sm text-ink-soft hover:text-ink sm:inline-flex">
            Templates
          </Link>
          <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
          <ButtonLink href="/register" variant="signal" size="sm">Start free</ButtonLink>
        </nav>
      </header>
      {children}
      <div className="print:hidden">
        <SiteFooter />
      </div>
    </div>
  );
}

/** "What has to be on an invoice", shared by the maker and every template. */
export const INVOICE_MUST_HAVES = [
  "Your business name and address",
  "Your VAT number if you charge VAT, and your company registration number if your country asks for it",
  "The customer's name and address",
  "A unique invoice number that follows on from your last one",
  "The invoice date, and when the work was done",
  "What you did or sold, how many and at what price",
  "The VAT rate and VAT amount, and the total",
  "When and how to pay",
];

export function MustHaves() {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <h2 className="font-display text-2xl leading-tight">What goes on an invoice</h2>
      <p className="mt-2 text-sm text-ink-soft">In most of Europe, an invoice to another business needs these. Rules differ a little per country, so check with your tax office or bookkeeper if you&apos;re unsure.</p>
      <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {INVOICE_MUST_HAVES.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-[15px] leading-snug">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
              <svg viewBox="0 0 24 24" aria-hidden className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>
            </span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
