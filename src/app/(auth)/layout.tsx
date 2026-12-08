import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1fr_minmax(0,560px)]">
      {/* Brand panel: a band on phones, a full column on desktop */}
      <section className="relative overflow-hidden bg-chrome px-6 pt-8 pb-24 text-white md:flex md:flex-col md:justify-between md:p-12">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl" />
        <Link href="/" className="relative">
          <Logo tone="light" className="text-lg" />
        </Link>
        <div className="relative mt-10 max-w-md md:mt-0">
          <p className="text-2xl leading-snug font-semibold tracking-tight md:text-4xl">
            Every inquiry, customer and teammate, <span className="text-brand-400">in one place.</span>
          </p>
          <p className="mt-3 hidden text-chrome-soft md:block">
            Built for small teams who&apos;d rather do the work than manage spreadsheets.
          </p>
        </div>
        <p className="relative hidden text-sm text-chrome-soft md:block">© Meridian</p>
      </section>

      <main className="relative -mt-16 px-4 pb-10 md:mt-0 md:flex md:items-center md:justify-center md:px-12">
        <div className="mx-auto w-full max-w-sm rounded-3xl border border-line/80 bg-surface p-6 shadow-raised md:border-0 md:bg-transparent md:p-0 md:shadow-none">
          {children}
        </div>
      </main>
    </div>
  );
}
