import type { CSSProperties } from "react";
import Link from "next/link";
import { BuildCard } from "@/components/auth/build-card";
import { Logo } from "@/components/logo";

const LINES = ["Quote it.", "Win it.", "Get paid."];
const STEPS = ["Lead", "Quote", "Paid"];

/**
 * The sign-in screens assemble themselves as they load: guide lines draw, the
 * headline rises out of its rules, the card lands and casts its shadow, then
 * each field slots in (see "Sign-in screens" in globals.css).
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1fr_minmax(0,600px)]">
      <section className="hero-panel relative overflow-hidden bg-chrome px-5 pt-6 pb-20 text-chrome-ink md:flex md:flex-col md:justify-between md:p-12">
        <span aria-hidden className="build-guide-x absolute inset-x-0 top-[68px] h-px bg-white/20 md:top-[96px]" />
        <span aria-hidden className="build-guide-y absolute inset-y-0 left-[20px] w-px bg-white/20 md:left-[48px]" />
        <Link href="/" className="relative inline-block">
          <Logo tone="light" className="text-lg" />
        </Link>
        <div className="relative mt-9 md:mt-0">
          <p aria-label={LINES.join(" ")} className="font-display text-[44px] leading-[0.9] uppercase sm:text-6xl md:text-[clamp(64px,7.4vw,124px)]">
            {LINES.map((line, i) => (
              <span key={line} aria-hidden className="build-line block overflow-hidden pb-[0.04em]">
                <span className={i === LINES.length - 1 ? "block text-signal" : "block"} style={{ "--d": 140 + i * 120 } as CSSProperties}>
                  {line}
                </span>
              </span>
            ))}
          </p>
          <span aria-hidden className="build-bar mt-5 block h-2.5 w-28 bg-signal md:mt-7 md:h-3 md:w-40" />
        </div>
        <ol className="relative hidden gap-8 font-mono text-xs tracking-[0.2em] text-chrome-soft uppercase md:flex">
          {STEPS.map((step, i) => (
            <li key={step} className="build-step" style={{ "--d": 900 + i * 110 } as CSSProperties}>
              <span className="text-signal">0{i + 1}</span> {step}
            </li>
          ))}
        </ol>
      </section>

      <main className="relative -mt-12 overflow-clip px-4 pb-12 md:mt-0 md:flex md:items-center md:justify-center md:px-12 md:py-12">
        <div className="relative mx-auto w-full max-w-md">
          {/* Drafting lines the card is built on. */}
          <span aria-hidden className="build-guide-x absolute -inset-x-[50vw] top-0 h-px bg-ink/15" />
          <span aria-hidden className="build-guide-x absolute -inset-x-[50vw] bottom-0 h-px bg-ink/15" style={{ animationDelay: "120ms" }} />
          <span aria-hidden className="build-guide-y absolute -inset-y-[50vh] left-0 w-px bg-ink/15" />
          <span aria-hidden className="build-guide-y absolute -inset-y-[50vh] right-0 w-px bg-ink/15" style={{ animationDelay: "200ms" }} />
          <span aria-hidden className="build-shadow absolute inset-0 translate-x-2 translate-y-2 rounded-3xl bg-ink" />
          <BuildCard>{children}</BuildCard>
        </div>
      </main>
    </div>
  );
}
