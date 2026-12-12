import Link from "next/link";
import { Logo } from "@/components/logo";

export const CONTACT_EMAIL = "avenordigitalstudios@gmail.com";
export const OPERATOR = "Avenor Digital Studios";

const PRODUCT = [
  { href: "/demo", label: "Live demo" },
  { href: "/demo/quote", label: "Example quote" },
  { href: "/demo/invoice", label: "Example invoice" },
  { href: "/tools/invoice-maker", label: "Free invoice maker" },
  { href: "/tools/quote-maker", label: "Free quote maker" },
  { href: "/tools/receipt-maker", label: "Free receipt maker" },
  { href: "/templates", label: "Invoice templates" },
  { href: "/start", label: "How to start" },
  { href: "/register", label: "Start free" },
  { href: "/login", label: "Sign in" },
];

const LEGAL = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

/** Footer for the public pages: product links, legal pages and how to reach us. */
export function SiteFooter() {
  return (
    <footer className="bg-chrome text-chrome-ink">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo tone="light" />
          <p className="mt-3 max-w-xs text-sm text-chrome-soft">Leads, quotes and invoices for small businesses.</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-5 inline-block font-mono text-xs break-all text-signal hover:underline">
            {CONTACT_EMAIL}
          </a>
        </div>
        <FooterLinks title="Product" links={PRODUCT} />
        <FooterLinks title="Legal" links={LEGAL} />
      </div>
      <div className="border-t border-chrome-line">
        <p className="mx-auto max-w-6xl px-5 py-5 font-mono text-[11px] tracking-[0.15em] text-chrome-soft uppercase">
          Meridian is made by {OPERATOR}
        </p>
      </div>
    </footer>
  );
}

function FooterLinks({ title, links }: { title: string; links: Array<{ href: string; label: string }> }) {
  return (
    <nav aria-label={title}>
      <p className="font-mono text-[11px] tracking-[0.2em] text-chrome-soft uppercase">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="hover:text-signal">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
