import Link from "next/link";
import { MustHaves, PublicFrame } from "@/components/tools/public-frame";
import { InvoiceMaker } from "@/components/tools/invoice-maker";
import { env } from "@/lib/env";
import type { DocKind } from "@/modules/tools/doc-kinds";
import { TRADES } from "@/modules/tools/trades";

export const TOOLS: { kind: DocKind; href: string; name: string }[] = [
  { kind: "invoice", href: "/tools/invoice-maker", name: "Invoice maker" },
  { kind: "quote", href: "/tools/quote-maker", name: "Quote maker" },
  { kind: "receipt", href: "/tools/receipt-maker", name: "Receipt maker" },
];

/** The page around a free maker: heading, the maker, how it works, examples, other tools. */
export function ToolPage({
  kind,
  heading,
  intro,
  steps,
}: {
  kind: DocKind;
  heading: string;
  intro: string;
  steps: { title: string; body: string }[];
}) {
  const siteHost = new URL(env.siteUrl).host;
  const self = TOOLS.find((t) => t.kind === kind)!;
  return (
    <PublicFrame>
      <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-5 sm:pt-12 print:max-w-none print:p-0">
        <div className="max-w-2xl print:hidden">
          <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Free tool · no sign-up</p>
          <h1 className="mt-3 text-[40px] leading-[1.04] sm:text-6xl">{heading}</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">{intro}</p>
        </div>

        <div className="mt-8 sm:mt-10 print:mt-0">
          <InvoiceMaker siteHost={siteHost} kind={kind} />
        </div>

        <div className="mt-16 space-y-10 print:hidden">
          <section>
            <h2 className="font-display text-2xl">How it works</h2>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-line bg-surface p-5">
                  <span className="font-mono text-sm text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                  <p className="mt-2 font-semibold">{s.title}</p>
                  <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {kind === "invoice" ? <MustHaves /> : null}

          {kind !== "receipt" ? (
            <section>
              <h2 className="font-display text-2xl">Start from an example</h2>
              <p className="mt-2 text-sm text-ink-soft">Examples with the lines your trade usually needs.</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {TRADES.map((t) => (
                  <li key={t.slug}>
                    <Link
                      href={kind === "invoice" ? `/templates/${t.slug}` : `${self.href}?t=${t.slug}`}
                      className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm hover:border-ink/30"
                    >
                      {t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h2 className="font-display text-2xl">More free tools</h2>
            <ul className="mt-5 flex flex-wrap gap-2">
              {TOOLS.filter((t) => t.kind !== kind).map((t) => (
                <li key={t.href}>
                  <Link href={t.href} className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm hover:border-ink/30">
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
