import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { stagger } from "@/lib/motion";

async function RedirectIfSignedIn() {
  if (await getCurrentUser()) redirect("/organizations");
  return null;
}

const STEPS: Array<{ icon: IconName; title: string; body: string }> = [
  { icon: "link", title: "Get the inquiry", body: "Share one link. Every request lands in your leads, never lost in a DM." },
  { icon: "leads", title: "Follow up", body: "See who's new, who you've called and who's waiting on a price." },
  { icon: "quote", title: "Send a quote", body: "Add your prices and send a link by WhatsApp or email in under a minute." },
  { icon: "check", title: "Get the yes", body: "Customers accept from their phone. You see it the moment they do." },
];

const FEATURES: Array<{ icon: IconName; title: string; body: string }> = [
  { icon: "smartphone", title: "Made for your phone", body: "Run the business from the van, the site or the sofa. No laptop needed." },
  { icon: "quote", title: "Quotes in a minute", body: "Tap your saved prices, send by WhatsApp. Customers accept with one tap, no app or login." },
  { icon: "eye", title: "Know when they've looked", body: "See the moment a customer opens your quote, and get a list of who to chase today." },
  { icon: "receipt", title: "Invoices that get paid", body: "Turn an accepted quote into an invoice in one tap, with your payment details and due date." },
  { icon: "trendingUp", title: "Know your numbers", body: "What's won this month and what's still waiting, right on your home screen." },
  { icon: "shield", title: "Private by design", body: "Your data is locked to your business at the database level and tested on every change." },
];

function PhoneMock() {
  return (
    <div className="relative mx-auto w-full max-w-[300px]" role="img" aria-label="Meridian on a phone: this month's sales, goal progress and today's follow-ups">
      <div className="animate-float rounded-[2.6rem] border-[7px] border-chrome bg-canvas p-3.5 pt-6 shadow-raised">
        <p className="text-[9px] font-medium tracking-[0.12em] text-ink-faint uppercase">Wednesday 9 December</p>
        <p className="font-display text-[22px] leading-tight">Good morning, Sarah</p>
        <div className="hero-panel mt-3 rounded-xl bg-chrome p-3.5 text-chrome-ink">
          <p className="text-[9px] tracking-[0.12em] text-chrome-soft uppercase">Won this month</p>
          <p className="font-display text-[28px] leading-none">€6,150</p>
          <div className="mt-3 flex justify-between text-[10px] text-chrome-soft"><span>Goal €8,000</span><span className="text-chrome-ink">77%</span></div>
          <span className="mt-1 block h-1 rounded-full bg-white/10"><span className="animate-grow-x block h-full w-[77%] rounded-full bg-saffron-400" /></span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            ["bg-saffron-400", "Waiting", "€12.8K"],
            ["bg-clay-500", "To be paid", "€3,425"],
          ].map(([dot, label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-surface p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] text-ink-soft"><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}</p>
              <p className="mt-1 font-display text-lg leading-none">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
          {[
            ["bg-brand-50 text-brand-700", "eye" as IconName, "Lisa de Vries", "Opened 3×, no answer yet", "€4,850"],
            ["bg-brick-50 text-brick-700", "receipt" as IconName, "Tom Bakker", "Payment 6 days late", "€980"],
          ].map(([tone, icon, name, note, amount]) => (
            <div key={name} className="flex items-center gap-2 p-2.5">
              <span className={`grid h-7 w-7 place-items-center rounded-lg ${tone}`}><Icon name={icon as IconName} className="h-3.5 w-3.5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium">{name}</span>
                <span className="block truncate text-[10px] text-ink-soft">{note}</span>
              </span>
              <span className="text-[11px] font-semibold">{amount}</span>
            </div>
          ))}
        </div>
      </div>
      {/* Notification */}
      <div className="animate-enter-scale absolute -bottom-5 -left-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 pr-4 shadow-raised sm:-left-10" style={stagger(6)}>
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-white"><Icon name="check" className="h-4 w-4" strokeWidth={2.5} /></span>
        <span>
          <span className="block text-sm font-semibold">Quote accepted</span>
          <span className="block text-xs text-ink-soft">Lisa de Vries · €4,850</span>
        </span>
      </div>
    </div>
  );
}

const INCLUDED = [
  "Unlimited leads, quotes and invoices",
  "Your own inquiry form link",
  "See when customers open a quote",
  "Saved prices and tax per line",
  "Invite your team",
  "Works on any phone, add it to your home screen",
];

const FAQ: Array<{ q: string; a: string }> = [
  { q: "Do my customers need an app or an account?", a: "No. They get a link by WhatsApp or email, see a clear quote in their browser and accept it with one tap." },
  { q: "Does it work on iPhone and Android?", a: "Yes, in any modern browser. You can add Meridian to your home screen so it opens like an app." },
  { q: "What does it cost?", a: "Nothing while we're in early access, and you don't need a card to start." },
  { q: "Is my data safe?", a: "Each business's data is kept separate at the database level, and those rules are tested automatically on every change. The database is hosted in the EU." },
  { q: "Can I use my own prices and VAT?", a: "Yes. Save the prices you use often, set the tax per line, and quotes and invoices add it up for you." },
  { q: "What happens after a customer says yes?", a: "You see it straight away. One tap turns the accepted quote into an invoice with your payment details and due date." },
];

const TRADES = ["Tilers", "Painters", "Gardeners", "Electricians", "Cleaners", "Photographers", "Carpenters", "Studios"];

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pt-5 pb-20 md:pb-28">
        <nav className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
            <ButtonLink href="/register" size="sm">Start free</ButtonLink>
          </div>
        </nav>

        <div className="mt-14 grid items-center gap-16 md:mt-20 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="animate-enter text-xs font-medium tracking-[0.14em] text-brand-700 uppercase">Leads · Quotes · Invoices</p>
            <h1 className="animate-enter mt-4 text-[44px] leading-[1.04] sm:text-6xl lg:text-[68px]" style={stagger(1)}>
              Turn inquiries into <span className="text-brand-700">paid&nbsp;work.</span>
            </h1>
            <p className="animate-enter mt-6 max-w-lg text-lg leading-relaxed text-ink-soft" style={stagger(2)}>
              Catch every inquiry, send a professional quote in a minute, and turn the yes into an invoice that gets paid. Built for small businesses, made for your phone.
            </p>
            <div className="animate-enter mt-8 flex flex-col gap-3 sm:flex-row" style={stagger(3)}>
              <ButtonLink href="/register" className="min-h-12 px-6 text-base">
                Start free <Icon name="arrowRight" className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" className="min-h-12 px-6 text-base">
                <Icon name="eye" className="h-4 w-4" /> See the demo
              </ButtonLink>
            </div>
            <p className="animate-enter mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft" style={stagger(4)}>
              {["No credit card", "Set up in minutes", "Works on any phone"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-brand-600" strokeWidth={2.25} /> {t}</span>
              ))}
            </p>
          </div>
          <div className="animate-enter-scale" style={stagger(2)}>
            <PhoneMock />
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <div className="border-y border-line bg-surface">
        <p className="mx-auto max-w-6xl px-5 py-5 text-center text-sm leading-relaxed text-ink-soft">
          <span className="mr-2 text-xs font-medium tracking-[0.14em] text-ink-faint uppercase">Made for</span>
          {TRADES.join(" · ")}
        </p>
      </div>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <p className="text-xs font-medium tracking-[0.14em] text-brand-700 uppercase">How it works</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl leading-tight md:text-5xl">From first message to money in the bank.</h2>
        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t border-ink pt-5">
              <span className="font-display text-sm text-ink-faint">0{i + 1}</span>
              <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section className="hero-panel bg-chrome text-chrome-ink">
        <div className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <p className="text-xs font-medium tracking-[0.14em] text-chrome-accent uppercase">What you get</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl leading-tight md:text-5xl">Everything a small team needs to win more work.</h2>
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl bg-chrome-line sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-chrome p-6 sm:p-7">
                <Icon name={f.icon} className="h-6 w-6 text-chrome-accent" />
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-chrome-soft">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-6xl px-5 pt-20 md:pt-28">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] text-brand-700 uppercase">Pricing</p>
            <h2 className="mt-3 max-w-xl font-display text-4xl leading-tight md:text-5xl">Free while we&apos;re in early access.</h2>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-soft">
              Use everything with your real customers. No card, no trial clock.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-5xl leading-none">€0</span>
              <span className="text-ink-soft">during early access</span>
            </div>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {INCLUDED.map((t) => (
                <li key={t} className="flex gap-2.5 text-[15px] leading-snug">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={2.5} /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/register" className="min-h-12 px-6 text-base">
                Start free <Icon name="arrowRight" className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/demo/quote" variant="secondary" className="min-h-12 px-6 text-base">See an example quote</ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {/* Questions */}
      <section className="mx-auto max-w-3xl px-5 pt-20 md:pt-28">
        <p className="text-xs font-medium tracking-[0.14em] text-brand-700 uppercase">Questions</p>
        <h2 className="mt-3 font-display text-4xl leading-tight md:text-5xl">Good to know.</h2>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <Icon name="plus" className="h-5 w-5 shrink-0 text-ink-faint transition-transform duration-300 group-open:rotate-45" />
              </summary>
              <p className="-mt-1 pb-5 pr-10 text-[15px] leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <div className="grid items-center gap-8 rounded-3xl border border-line bg-surface p-8 md:grid-cols-[1fr_auto] md:p-12">
          <div>
            <h2 className="font-display text-3xl leading-tight md:text-4xl">Your next customer is already asking.</h2>
            <p className="mt-3 max-w-lg text-ink-soft">Set up your inquiry form today and send your first quote before lunch. Free to start.</p>
          </div>
          <ButtonLink href="/register" className="min-h-12 px-6 text-base">
            Create your account <Icon name="arrowRight" className="h-4 w-4" />
          </ButtonLink>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-ink-soft">
          <Logo />
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/demo" className="hover:text-ink">Demo</Link>
            <Link href="/demo/quote" className="hover:text-ink">Example quote</Link>
            <Link href="/login" className="hover:text-ink">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
