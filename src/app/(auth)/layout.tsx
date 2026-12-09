import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1fr_minmax(0,560px)]">
      {/* Brand panel: a band on phones, a full column on desktop */}
      <section className="relative overflow-hidden bg-chrome px-6 pt-8 pb-24 text-chrome-ink md:flex md:flex-col md:justify-between md:p-12">
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
        <div aria-hidden className="animate-rise pointer-events-none absolute top-6 right-8 h-16 w-16 rounded-full bg-saffron-400 md:top-auto md:right-16 md:bottom-40 md:h-40 md:w-40" />
        <svg aria-hidden viewBox="0 0 400 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full md:h-40">
          <path d="M0 40 C 60 15, 120 25, 190 38 S 330 20, 400 28 V80 H0Z" fill="#c25b36" opacity=".85" />
          <path d="M0 58 C 80 38, 150 56, 230 50 S 350 42, 400 48 V80 H0Z" fill="#4a6b37" />
        </svg>
        <Link href="/" className="relative">
          <Logo tone="light" className="text-lg" />
        </Link>
        <div className="relative mt-10 max-w-md md:mt-0">
          <p className="font-display text-[28px] leading-tight font-medium md:text-5xl">
            Every inquiry, customer and teammate, <span className="italic text-saffron-300">in one place.</span>
          </p>
          <p className="mt-3 hidden text-chrome-soft md:block">
            Built for small teams who&apos;d rather do the work than manage spreadsheets.
          </p>
        </div>
        <p className="relative hidden md:block" />
      </section>

      <main className="relative -mt-16 px-4 pb-10 md:mt-0 md:flex md:items-center md:justify-center md:px-12">
        <div className="mx-auto w-full max-w-sm rounded-3xl border border-line/80 bg-surface p-6 shadow-raised md:border-0 md:bg-transparent md:p-0 md:shadow-none">
          {children}
        </div>
      </main>
    </div>
  );
}
