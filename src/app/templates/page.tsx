import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { MustHaves, PublicFrame } from "@/components/tools/public-frame";
import { buttonClasses } from "@/components/ui/button";
import { TRADES } from "@/modules/tools/trades";

export const metadata: Metadata = {
  title: "Free invoice templates for every trade",
  description: "Free invoice templates for plumbers, electricians, cleaners, painters, gardeners and more. Fill one in and download it as a PDF, no sign-up.",
  alternates: { canonical: "/templates" },
  openGraph: { title: "Free invoice templates", description: "Example invoices for every trade. Fill one in and download a PDF.", images: ["/og.png"] },
};

export default function TemplatesPage() {
  return (
    <PublicFrame>
      <main className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:pt-14">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Free · no sign-up</p>
          <h1 className="mt-3 text-[40px] leading-[1.04] sm:text-6xl">Invoice templates for your trade</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">
            Each one comes with the lines your trade usually needs and tips on what to put on it. Open one, change it to your own work and prices, and download a PDF.
          </p>
          <Link href="/tools/invoice-maker" className={buttonClasses("signal", "md", "mt-6")}>
            Start with a blank invoice <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
        </div>

        <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TRADES.map((t) => (
            <li key={t.slug}>
              <Link href={`/templates/${t.slug}`} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-ink/25">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-display text-xl">{t.name}</span>
                  <Icon name="arrowRight" className="h-4 w-4 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </span>
                <span className="mt-2 text-sm text-ink-soft">{t.intro}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-14">
          <MustHaves />
        </div>
      </main>
    </PublicFrame>
  );
}
