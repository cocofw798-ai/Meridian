import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { BrokerCard } from "@/components/markets/broker-card";
import { MarketWatch } from "@/components/markets/market-watch";

export const metadata: Metadata = { title: "Markets" };

export default function MarketsPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
        <header className="animate-enter">
          <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Markets</p>
          <h1 className="mt-2 text-[40px] leading-[1.04] sm:text-6xl">Keep an eye on the market.</h1>
          <p className="mt-3 max-w-2xl text-[15px] text-ink-soft">
            Follow real share prices: the big names, your suppliers, or the fund your savings sit in. For information only. Meridian doesn&apos;t buy
            or sell investments; if you want to invest, use a licensed bank or broker.
          </p>
        </header>
        <div className="mt-8 space-y-6">
          <MarketWatch />
          <BrokerCard />
        </div>
      </main>
    </>
  );
}
