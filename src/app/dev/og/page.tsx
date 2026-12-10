import { notFound } from "next/navigation";
import { LogoMark } from "@/components/logo";

/** Source for public/og.png (1200×630), screenshotted locally. Never available in production. */
export default function OgSource() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="relative flex h-[630px] w-[1200px] overflow-hidden bg-canvas">
      <div className="flex flex-1 flex-col justify-between p-16">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-lg bg-chrome"><LogoMark className="h-8 w-8" /></span>
          <span className="font-display text-4xl">Meridian</span>
        </div>
        <h1 className="text-[92px] leading-[0.86] uppercase">
          Turn inquiries into <span className="inline-block bg-signal px-2">paid work.</span>
        </h1>
        <p className="font-mono text-xl tracking-[0.12em] text-ink-soft uppercase">Leads · quotes · invoices</p>
      </div>
      <div className="hero-panel flex w-[400px] flex-col justify-center gap-4 border-l-4 border-ink bg-chrome p-12 text-chrome-ink">
        <p className="font-mono text-sm tracking-[0.16em] text-chrome-soft uppercase">Won this month</p>
        <p className="font-display text-7xl leading-none">€6,150</p>
        <div className="mt-4 flex justify-between text-lg text-chrome-soft"><span>Goal €8,000</span><span className="text-chrome-ink">77%</span></div>
        <span className="block h-3 bg-white/10"><span className="block h-full w-[77%] bg-signal" /></span>
        <div className="mt-8 flex items-center gap-4 rounded-lg border-2 border-ink bg-surface p-5 text-ink shadow-[6px_6px_0_0_var(--color-signal)]">
          <span className="grid h-12 w-12 place-items-center rounded-md border-2 border-ink bg-brand-400 text-2xl">✓</span>
          <span><span className="block text-lg font-bold">Quote accepted</span><span className="block text-ink-soft">Lisa de Vries · €4,850</span></span>
        </div>
      </div>
    </div>
  );
}
