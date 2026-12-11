import type { Metadata } from "next";
import Link from "next/link";
import { MustHaves, PublicFrame } from "@/components/tools/public-frame";
import { InvoiceMaker } from "@/components/tools/invoice-maker";
import { env } from "@/lib/env";
import { TRADES } from "@/modules/tools/trades";

export const metadata: Metadata = {
  title: "Free invoice maker: no sign-up, download as PDF",
  description: "Make a professional invoice in your browser and download it as a PDF. Free, no account needed, and nothing is uploaded. VAT per line, any currency.",
  alternates: { canonical: "/tools/invoice-maker" },
  openGraph: { title: "Free invoice maker", description: "Make an invoice and download it as a PDF. Free, no sign-up.", images: ["/og.png"] },
};

const STEPS = [
  { title: "Fill it in", body: "Your details, your customer, and a line for each thing you did. Totals and VAT add up as you type." },
  { title: "Download the PDF", body: "Tap Download PDF and choose “Save as PDF”. Send it by email or WhatsApp like any file." },
  { title: "Next time, it remembers", body: "Your business details stay on this device, and “Next invoice” counts the number up for you." },
];

export default function InvoiceMakerPage() {
  const siteHost = new URL(env.siteUrl).host;
  return (
    <PublicFrame>
      <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-5 sm:pt-12 print:max-w-none print:p-0">
        <div className="max-w-2xl print:hidden">
          <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Free tool · no sign-up</p>
          <h1 className="mt-3 text-[40px] leading-[1.04] sm:text-6xl">Free invoice maker</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">
            Make a clean invoice on your phone and download it as a PDF. No account, no watermark, and nothing you type leaves your device.
          </p>
        </div>

        <div className="mt-8 sm:mt-10 print:mt-0">
          <InvoiceMaker siteHost={siteHost} />
        </div>

        <div className="mt-16 space-y-10 print:hidden">
          <section>
            <h2 className="font-display text-2xl">How it works</h2>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-line bg-surface p-5">
                  <span className="font-mono text-sm text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                  <p className="mt-2 font-semibold">{s.title}</p>
                  <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <MustHaves />

          <section>
            <h2 className="font-display text-2xl">Start from an example</h2>
            <p className="mt-2 text-sm text-ink-soft">Example invoices with the lines your trade usually needs.</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {TRADES.map((t) => (
                <li key={t.slug}>
                  <Link href={`/templates/${t.slug}`} className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm hover:border-ink/30">
                    {t.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </PublicFrame>
  );
}
