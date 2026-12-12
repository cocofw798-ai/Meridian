import type { CSSProperties } from "react";
import Link from "next/link";
import { BuildCard } from "@/components/auth/build-card";
import { Logo } from "@/components/logo";

const LINES = [
  ["Quote", "it."],
  ["Win", "it."],
  ["Get", "paid."],
];
const STEPS = ["Lead", "Quote", "Paid"];

const delay = (ms: number) => ({ "--d": ms }) as CSSProperties;

/**
 * The sign-in screens assemble themselves as they load: guide lines draw, the
 * grid and glow fade up, the headline comes into focus word by word, then the
 * card sharpens into place with a light tracing its edge and each field
 * follows (see "Sign-in screens" in globals.css).
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  let word = 0;
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1fr_minmax(0,600px)]">
      <section className="hero-panel relative overflow-hidden bg-chrome px-5 pt-6 pb-20 text-chrome-ink md:flex md:flex-col md:justify-between md:p-12">
        <div aria-hidden className="build-grid grid-lines absolute inset-0" />
        <div aria-hidden className="build-glow aurora -bottom-40 -left-24 h-[380px] w-[520px] opacity-60 md:-bottom-24 md:h-[60%] md:w-[85%]" />
        <span aria-hidden className="build-guide-x absolute inset-x-0 top-[68px] h-px bg-white/10 md:top-[96px]" />
        <span aria-hidden className="build-guide-y absolute inset-y-0 left-[20px] w-px bg-white/10 md:left-[48px]" />
        <Link href="/" className="relative inline-block">
          <Logo tone="light" className="text-lg" />
        </Link>
        <div className="relative mt-9 md:mt-0">
          <p className="font-display text-[46px] leading-[1.02] sm:text-6xl md:text-[clamp(56px,6.2vw,104px)]">
            <span className="sr-only">{LINES.map((l) => l.join(" ")).join(" ")}</span>
            {LINES.map((words, line) => (
              <span key={line} aria-hidden className="block">
                {words.map((w) => (
                  <span key={w} className={`build-word mr-[0.22em] pb-[0.06em] ${line === LINES.length - 1 ? "text-glow" : ""}`} style={delay(150 + word++ * 90)}>
                    {w}
                  </span>
                ))}
              </span>
            ))}
          </p>
          <p className="build-step mt-5 max-w-sm text-[15px] leading-relaxed text-chrome-soft md:text-base" style={delay(760)}>
            Leads, quotes and invoices for small businesses, right on your phone.
          </p>
        </div>
        <ol className="relative hidden items-center gap-2 md:flex">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              {i > 0 ? <span aria-hidden className="build-guide-x h-px w-8 bg-white/20" style={{ animationDelay: `${950 + i * 120}ms` }} /> : null}
              <span className="build-step inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm backdrop-blur" style={delay(900 + i * 120)}>
                <span className="font-mono text-xs text-signal">0{i + 1}</span> {step}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <main className="relative -mt-12 overflow-clip px-4 pb-12 md:mt-0 md:flex md:items-center md:justify-center md:px-12 md:py-12">
        <div aria-hidden className="build-grid grid-lines absolute inset-0 hidden md:block" />
        <div className="relative mx-auto w-full max-w-md">
          {/* Guide lines the card is built on, with marks at its corners. */}
          <span aria-hidden className="build-guide-x absolute -inset-x-[50vw] top-0 hidden h-px bg-ink/[0.07] md:block" />
          <span aria-hidden className="build-guide-x absolute -inset-x-[50vw] bottom-0 hidden h-px bg-ink/[0.07] md:block" style={{ animationDelay: "120ms" }} />
          <span aria-hidden className="build-guide-y absolute -inset-y-[50vh] left-0 hidden w-px bg-ink/[0.07] md:block" />
          <span aria-hidden className="build-guide-y absolute -inset-y-[50vh] right-0 hidden w-px bg-ink/[0.07] md:block" style={{ animationDelay: "200ms" }} />
          {["-top-[6px] -left-[6px]", "-top-[6px] -right-[6px]", "-bottom-[6px] -left-[6px]", "-right-[6px] -bottom-[6px]"].map((pos) => (
            <span key={pos} aria-hidden className={`build-step absolute hidden h-[11px] w-[11px] md:block ${pos}`} style={delay(700)}>
              <span className="absolute top-0 left-1/2 h-full w-px -translate-x-1/2 bg-ink/40" />
              <span className="absolute top-1/2 left-0 h-px w-full -translate-y-1/2 bg-ink/40" />
            </span>
          ))}
          <div aria-hidden className="build-glow absolute -inset-10 rounded-[3rem] bg-[radial-gradient(closest-side,rgb(16_185_129/0.16),rgb(59_102_246/0.08),transparent)] blur-2xl" />
          <BuildCard>{children}</BuildCard>
        </div>
      </main>
    </div>
  );
}
