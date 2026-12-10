import { notFound } from "next/navigation";
import { LogoMark } from "@/components/logo";

/** Source for public/og.png (1200×630), screenshotted locally. Never available in production. */
export default function OgSource() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="hero-panel relative flex h-[630px] w-[1200px] overflow-hidden bg-chrome text-chrome-ink">
      <div className="grid-lines absolute inset-0" />
      <div className="aurora top-[-120px] left-[-80px] h-[520px] w-[900px] opacity-50" />
      <div className="relative flex flex-1 flex-col justify-between p-16">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10"><LogoMark className="h-8 w-8" /></span>
          <span className="font-display text-4xl">Meridian</span>
        </div>
        <h1 className="text-[88px] leading-[1.02] tracking-[-0.05em]">
          Turn inquiries into <span className="text-glow">paid work.</span>
        </h1>
        <p className="text-2xl text-chrome-soft">Leads, quotes and invoices for small businesses</p>
      </div>
      <div className="relative flex w-[400px] flex-col justify-center gap-4 p-12 pl-0">
        <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-7 backdrop-blur">
          <p className="text-sm text-chrome-soft">Won this month</p>
          <p className="mt-2 font-display text-7xl leading-none">€6,150</p>
          <div className="mt-6 flex justify-between text-lg text-chrome-soft"><span>Goal €8,000</span><span className="text-chrome-ink">77%</span></div>
          <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-white/10"><span className="block h-full w-[77%] rounded-full bg-gradient-to-r from-brand-400 to-cyan-400" /></span>
        </div>
        <div className="flex items-center gap-4 rounded-2xl bg-surface p-5 text-ink shadow-glow">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-100 text-2xl text-brand-700">✓</span>
          <span><span className="block text-lg font-semibold">Quote accepted</span><span className="block text-ink-soft">Lisa de Vries · €4,850</span></span>
        </div>
      </div>
    </div>
  );
}
