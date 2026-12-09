import { notFound } from "next/navigation";
import { LogoMark } from "@/components/logo";

/** Source for public/og.png (1200×630), screenshotted locally. Never available in production. */
export default function OgSource() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="relative h-[630px] w-[1200px] overflow-hidden bg-canvas">
      <div className="blob absolute -top-40 -left-24 h-[28rem] w-[28rem] bg-saffron-200/70 blur-2xl" />
      <div className="absolute top-20 left-20 flex items-center gap-3">
        <span className="arch-sm grid h-14 w-12 place-items-center bg-chrome"><LogoMark className="h-8 w-8" /></span>
        <span className="font-display text-4xl font-semibold">Meridian</span>
      </div>
      <h1 className="absolute top-52 left-20 max-w-[640px] text-[76px] leading-[1.02] font-medium">
        Turn inquiries into <span className="italic text-brand-700">paid work.</span>
      </h1>
      <p className="absolute bottom-20 left-20 text-2xl text-ink-soft">Leads, quotes and invoices for small businesses.</p>
      <div className="arch absolute top-16 right-24 bottom-0 w-[340px] overflow-hidden bg-chrome">
        <div className="bg-grid absolute inset-0" />
        <div className="absolute top-20 left-1/2 h-36 w-36 -translate-x-1/2 rounded-full bg-saffron-400" />
        <svg viewBox="0 0 300 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-72 w-full">
          <path d="M0 60 C 60 30, 110 40, 160 55 S 250 40, 300 30 V200 H0Z" fill="#d6744f" />
          <path d="M0 100 C 70 75, 130 95, 190 90 S 270 80, 300 86 V200 H0Z" fill="#5f8546" />
          <path d="M0 140 C 80 120, 150 140, 220 132 S 280 126, 300 130 V200 H0Z" fill="#3b552d" />
        </svg>
      </div>
      <div className="absolute top-64 right-72 rotate-[-6deg] rounded-2xl bg-surface px-5 py-3 shadow-raised">
        <p className="text-sm text-ink-soft">Quote accepted</p>
        <p className="font-display text-3xl font-semibold">€4,850</p>
      </div>
    </div>
  );
}
