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

const EXAMPLE_EVENTS = [
  { icon: "leads" as IconName, tone: "bg-sky-400/15 text-sky-300", title: "New inquiry", body: "Sarah K. · Kitchen renovation" },
  { icon: "send" as IconName, tone: "bg-amber-400/15 text-amber-300", title: "Quote Q-0042 sent", body: "€4,850.00 · via WhatsApp" },
  { icon: "check" as IconName, tone: "bg-brand-400/20 text-brand-300", title: "Quote accepted", body: "Sarah K. said yes · €4,850.00" },
];

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-sm lg:mx-0" aria-label="Example of the Meridian dashboard" role="img">
      <div className="animate-float rounded-[28px] border border-white/10 bg-chrome-2/90 p-4 shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between">
          <span className="text-xs text-chrome-soft">Won this month</span>
          <span className="rounded-full bg-brand-400/15 px-2 py-0.5 text-[11px] font-medium text-brand-300">Example</span>
        </div>
        <p className="text-gradient mt-1 text-4xl font-semibold tracking-tight tabular-nums">€12,480</p>
        <div className="mt-4 flex h-20 items-end gap-1.5">
          {[38, 55, 30, 70, 48, 85, 62, 95].map((h, i) => (
            <span key={i} className="animate-enter flex-1 rounded-t-md bg-gradient-to-t from-brand-600 to-brand-400" style={{ ...stagger(i + 2), height: `${h}%` }} />
          ))}
        </div>
        <div className="relative mt-4 h-[68px]">
          {EXAMPLE_EVENTS.map((e, i) => (
            <div key={e.title} className="animate-slide-cycle absolute inset-0 flex items-center gap-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10" style={stagger(i)}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${e.tone}`}>
                <Icon name={e.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-white">{e.title}</span>
                <span className="block truncate text-xs text-chrome-soft">{e.body}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="animate-float absolute -bottom-6 -left-6 hidden rounded-2xl border border-white/10 bg-white p-3 text-ink shadow-2xl sm:block [animation-delay:-3s]">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500 text-white"><Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /></span>
          Accepted
        </p>
        <p className="mt-0.5 text-xs text-ink-soft">Q-0042 · just now</p>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      {/* Hero */}
      <section className="relative overflow-hidden bg-chrome text-white">
        <div aria-hidden className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
        <div aria-hidden className="animate-drift absolute -top-40 right-[-15%] h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-3xl" />
        <div aria-hidden className="animate-drift absolute -bottom-40 left-[-20%] h-96 w-96 rounded-full bg-emerald-300/10 blur-3xl [animation-delay:-7s]" />
        <div className="relative mx-auto max-w-6xl px-5 pt-5 pb-20 md:pb-28">
          <nav className="flex items-center justify-between">
            <Logo tone="light" className="text-lg" />
            <div className="flex items-center gap-2">
              <ButtonLink href="/login" variant="onDark" size="sm" className="border-transparent">Sign in</ButtonLink>
              <ButtonLink href="/register" variant="accent" size="sm" className="hidden sm:inline-flex">Start free</ButtonLink>
            </div>
          </nav>

          <div className="mt-14 grid items-center gap-14 md:mt-20 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="animate-enter inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-chrome-soft">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-brand-400" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-400" />
                </span>
                For trades, studios and service businesses
              </p>
              <h1 className="animate-enter mt-6 text-[2.6rem] leading-[1.05] font-semibold tracking-tight sm:text-6xl" style={stagger(1)}>
                Turn inquiries into <span className="text-gradient">paid work.</span>
              </h1>
              <p className="animate-enter mt-5 max-w-xl text-lg text-chrome-soft" style={stagger(2)}>
                Catch every lead, send a professional quote in a minute and get a yes straight from your customer&apos;s phone. All in one place your whole team can use.
              </p>
              <div className="animate-enter mt-8 flex flex-col gap-3 sm:flex-row" style={stagger(3)}>
                <ButtonLink href="/register" variant="accent" className="min-h-12 px-6 text-base shadow-[0_0_40px_-8px] shadow-brand-500/60">
                  Get started free <Icon name="arrowRight" className="h-4 w-4" />
                </ButtonLink>
                <ButtonLink href="/login" variant="onDark" className="min-h-12 px-6 text-base">I have an account</ButtonLink>
              </div>
              <p className="animate-enter mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-chrome-soft" style={stagger(4)}>
                <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-brand-400" /> No credit card</span>
                <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-brand-400" /> Set up in minutes</span>
                <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-brand-400" /> Works on any phone</span>
              </p>
            </div>
            <div className="animate-enter-scale" style={stagger(3)}>
              <HeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <p className="text-sm font-semibold text-brand-700">How it works</p>
        <h2 className="mt-2 max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">From “can you do this?” to “yes, let&apos;s go” in four steps.</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="lift relative rounded-2xl border border-line/80 bg-surface p-5 shadow-card">
              <span className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-chrome text-brand-400"><Icon name={s.icon} /></span>
                <span className="font-mono text-xs text-ink-faint">0{i + 1}</span>
              </span>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section className="border-y border-line/80 bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">Everything a small team needs to win more work.</h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100"><Icon name={f.icon} /></span>
                <div>
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <div className="relative overflow-hidden rounded-3xl bg-chrome px-6 py-12 text-center text-white shadow-raised md:py-16">
          <div aria-hidden className="bg-grid absolute inset-0" />
          <div aria-hidden className="animate-drift absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Your next customer is already asking.</h2>
            <p className="mx-auto mt-3 max-w-md text-chrome-soft">Set up your inquiry form today and send your first quote before lunch.</p>
            <ButtonLink href="/register" variant="accent" className="mt-8 min-h-12 px-6 text-base">
              Create your free account <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </section>

      <footer className="border-t border-line/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-ink-soft">
          <Logo />
          <span>Made for small businesses that do great work.</span>
        </div>
      </footer>
    </div>
  );
}
