import type { Metadata } from "next";
import { PublicFrame } from "@/components/tools/public-frame";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Start in 5 minutes",
  description: "Set up Meridian on your phone in 5 minutes: your free page, your inquiry link and your first quote. Free while it's new, no card needed.",
  alternates: { canonical: "/start" },
  openGraph: { title: "Start with Meridian in 5 minutes", description: "Your free page, your inquiry link and your first quote, on your phone.", images: ["/og.png"] },
};

const STEPS: Array<{ title: string; body: string; where: string }> = [
  { title: "Make your free account", body: "Your email and a password. No card. It takes a minute.", where: "Tap Start free below" },
  { title: "Name your business", body: "Your name, then your business name, currency and time zone. Add your logo and address later in Settings, they go on every quote.", where: "Right after signing up" },
  { title: "Turn on your inquiry link", body: "One link where customers ask for a price. Put it in your Instagram bio, WhatsApp status and Google profile. Every request lands in Leads.", where: "Menu → Leads → Share form" },
  { title: "Make your own page", body: "A free web page with your services, prices and a Book a time button. Share it like a business card.", where: "Menu → Your page" },
  { title: "Send your first quote", body: "Pick the customer, add the work, send it by WhatsApp. They accept with one tap, no app or login. Then it's one tap to the invoice.", where: "Home → Send your first quote" },
  { title: "Put it on your home screen", body: "Then it opens like an app. Android: browser menu (⋮) → Install app or Add to Home screen. iPhone: Share → Add to Home Screen.", where: "In your phone's browser" },
];

const FAQ: Array<[string, string]> = [
  ["What does it cost?", "Everything is free while Meridian is new. Later there's a free plan (10 quotes and 10 invoices a month) and Pro for €15 a month. Businesses that join now keep everything free for 30 days after paid plans start."],
  ["Do my customers need an app?", "No. They get a link and open your quote or invoice in their browser."],
  ["Where is my data?", "In the EU. Only your business sees it."],
  ["Which languages?", "The app works in English, Dutch, German, French and Spanish, and customers can read your quotes in those languages too."],
];

/** A short public guide to send new businesses: from sign-up to the first quote. */
export default function StartPage() {
  return (
    <PublicFrame>
      <main className="mx-auto max-w-3xl px-5 pt-10 pb-16 sm:pt-14">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Start here</p>
        <h1 className="mt-3 text-[40px] leading-[1.04] sm:text-6xl">Up and running in 5 minutes</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">
          Six steps on your phone. After step 5 you&apos;ve sent a real quote your customer can accept with one tap.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="/register" variant="signal">Start free</ButtonLink>
          <ButtonLink href="/demo" variant="ghost">Try the demo first</ButtonLink>
        </div>

        <ol className="mt-10 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4 rounded-2xl border border-line bg-surface p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 font-mono text-sm font-semibold text-brand-700">{i + 1}</span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
                <p className="mt-2 font-mono text-[11px] tracking-[0.12em] text-ink-soft uppercase">{s.where}</p>
              </div>
            </li>
          ))}
        </ol>

        <section className="mt-12">
          <h2 className="font-display text-2xl">Bonus: invite a business you know</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            Menu → Invite a business gives you a link. For every business that joins with it and sends its first quote or invoice,
            you get an extra free month once paid plans start (up to 12).
          </p>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-2xl">Questions</h2>
          <dl className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
            {FAQ.map(([q, a]) => (
              <div key={q} className="p-5">
                <dt className="font-semibold">{q}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-soft">{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-12 rounded-2xl bg-chrome p-6 text-chrome-ink sm:p-8">
          <p className="font-display text-2xl leading-tight">Ready? Your first quote is 5 minutes away.</p>
          <div className="mt-5">
            <ButtonLink href="/register" variant="onDark">Start free</ButtonLink>
          </div>
        </div>
      </main>
    </PublicFrame>
  );
}
