import { notFound } from "next/navigation";
import { LogoMark } from "@/components/logo";

/** Source for public/og.png (1200×630), screenshotted locally. Never available in production. */
export default function OgSource() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="relative flex h-[630px] w-[1200px] overflow-hidden bg-canvas">
      <div className="flex flex-1 flex-col justify-between p-20">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-chrome"><LogoMark className="h-8 w-8" /></span>
          <span className="font-display text-4xl font-semibold">Meridian</span>
        </div>
        <h1 className="text-[76px] leading-[1.03]">
          Turn inquiries into <span className="text-brand-600">paid work.</span>
        </h1>
        <p className="text-2xl text-ink-soft">Leads, quotes and invoices for small businesses.</p>
      </div>
      <div className="hero-panel flex w-[420px] flex-col justify-center gap-4 bg-chrome p-12 text-chrome-ink">
        <p className="text-sm tracking-[0.14em] text-chrome-soft uppercase">Won this month</p>
        <p className="font-display text-7xl leading-none">€6,150</p>
        <div className="mt-4 flex justify-between text-lg text-chrome-soft"><span>Goal €8,000</span><span className="text-chrome-ink">77%</span></div>
        <span className="block h-2 rounded-full bg-white/10"><span className="block h-full w-[77%] rounded-full bg-brand-400" /></span>
        <div className="mt-8 flex items-center gap-4 rounded-2xl bg-surface p-5 text-ink">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-2xl text-white">✓</span>
          <span><span className="block text-lg font-semibold">Quote accepted</span><span className="block text-ink-soft">Lisa de Vries · €4,850</span></span>
        </div>
      </div>
    </div>
  );
}
