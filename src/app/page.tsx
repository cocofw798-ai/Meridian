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
  { icon: "leads" as IconName, tone: "bg-clay-100 text-clay-700", title: "New inquiry", body: "Sarah K. · Kitchen tiles" },
  { icon: "eye" as IconName, tone: "bg-saffron-100 text-saffron-800", title: "Quote opened", body: "Sarah K. is reading Q-0042" },
  { icon: "check" as IconName, tone: "bg-brand-100 text-brand-700", title: "Quote accepted", body: "€4,850 · just now" },
];

const TRADES = ["Tilers", "Painters", "Gardeners", "Photographers", "Cleaners", "Electricians", "Florists", "Plumbers", "Studios", "Carpenters"];

function HeroVisual() {
  return (
    <div className="relative mx-auto h-[470px] w-full max-w-[340px]" aria-label="Example of Meridian on a phone" role="img">
      {/* The arch */}
      <div className="arch absolute inset-x-4 top-0 bottom-0 overflow-hidden bg-chrome shadow-raised">
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div aria-hidden className="animate-rise absolute top-9 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full bg-saffron-400">
          <div className="h-full w-full rounded-full bg-[radial-gradient(circle_at_35%_35%,#fdf6e4bb,transparent_60%)]" />
        </div>
        <svg aria-hidden viewBox="0 0 300 120" preserveAspectRatio="none" className="absolute inset-x-0 top-[120px] h-24 w-full">
          <path d="M0 60 C 60 30, 110 40, 160 55 S 250 40, 300 30 V120 H0Z" fill="#d6744f" opacity=".9" />
          <path d="M0 80 C 70 55, 130 75, 190 70 S 270 60, 300 66 V120 H0Z" fill="#5f8546" />
        </svg>
        <div className="absolute inset-x-4 top-[196px] rounded-3xl bg-surface p-4 text-ink">
          <p className="text-xs text-ink-soft">Won this month</p>
          <p className="font-display text-4xl font-semibold tabular-nums">€12,480</p>
          <div className="mt-3 flex h-12 items-end gap-1.5">
            {[38, 55, 30, 70, 48, 85, 62, 95].map((h, i) => (
              <span key={i} className={`arch-sm animate-rise flex-1 ${i === 7 ? "bg-brand-500" : "bg-saffron-200"}`} style={{ ...stagger(i + 2), height: `${h}%` }} />
            ))}
          </div>
          <div className="relative mt-3 h-[60px]">
            {EXAMPLE_EVENTS.map((e, i) => (
              <div key={e.title} className="animate-slide-cycle absolute inset-0 flex items-center gap-3 rounded-2xl bg-muted p-2.5" style={stagger(i)}>
                <span className={`blob grid h-10 w-10 shrink-0 place-items-center ${e.tone}`}>
                  <Icon name={e.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{e.title}</span>
                  <span className="block truncate text-xs text-ink-soft">{e.body}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Stickers */}
      <div className="animate-float absolute top-16 -left-2 rotate-[-8deg] rounded-2xl bg-clay-500 px-3.5 py-2 text-sm font-semibold text-white shadow-raised">
        New inquiry ✦
      </div>
      <div className="animate-float absolute top-44 -right-3 rotate-[7deg] rounded-full bg-saffron-300 px-4 py-2 text-sm font-semibold text-saffron-900 shadow-raised [animation-delay:-2s]">
        Opened 3×
      </div>
      <div className="animate-float blob absolute -right-2 -bottom-6 grid h-24 w-24 place-items-center bg-brand-600 text-center text-xs font-semibold text-white shadow-raised [animation-delay:-4s]">
        <span><Icon name="check" className="mx-auto mb-0.5 h-5 w-5" strokeWidth={2.5} />Accepted</span>
      </div>
    </div>
  );
}

function Squiggle({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 14" preserveAspectRatio="none" className={className}>
      <path d="M3 9 C 30 3, 55 13, 85 7 S 140 3, 170 8 S 192 9, 197 6" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" pathLength={1} className="animate-draw" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      {/* Hero */}
      <section className="relative">
        <div aria-hidden className="blob animate-morph absolute -top-32 -right-24 h-96 w-96 bg-saffron-200/60 blur-2xl" />
        <div aria-hidden className="blob animate-morph absolute top-80 -left-32 h-80 w-80 bg-brand-200/50 blur-2xl [animation-delay:-6s]" />
        <div className="relative mx-auto max-w-6xl px-5 pt-5 pb-16 md:pb-24">
          <nav className="flex items-center justify-between">
            <Logo />
            <div className="flex items-center gap-2">
              <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
              <ButtonLink href="/register" size="sm">Start free</ButtonLink>
            </div>
          </nav>

          <div className="mt-12 grid items-center gap-14 md:mt-16 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="animate-enter inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-soft shadow-card ring-1 ring-line">
                <span className="text-clay-500">✦</span> For trades, studios and service businesses
              </p>
              <h1 className="animate-enter mt-6 text-[2.9rem] leading-[1.02] font-medium sm:text-7xl" style={stagger(1)}>
                Turn inquiries into{" "}
                <span className="relative inline-block italic text-brand-700">
                  paid work.
                  <Squiggle className="absolute -bottom-2 left-0 h-3.5 w-full text-saffron-400" />
                </span>
              </h1>
              <p className="animate-enter mt-6 max-w-xl text-lg leading-relaxed text-ink-soft" style={stagger(2)}>
                Catch every lead, send a beautiful quote in a minute and get a yes straight from your customer&apos;s phone. Then turn it into an invoice that gets paid.
              </p>
              <div className="animate-enter mt-8 flex flex-col gap-3 sm:flex-row" style={stagger(3)}>
                <ButtonLink href="/register" className="min-h-13 px-7 text-base">
                  Get started free <Icon name="arrowRight" className="h-4 w-4" />
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" className="min-h-13 px-7 text-base">I have an account</ButtonLink>
              </div>
              <p className="animate-enter mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-soft" style={stagger(4)}>
                {["No credit card", "Set up in minutes", "Works on any phone"].map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-brand-600" strokeWidth={2.25} /> {t}</span>
                ))}
              </p>
            </div>
            <div className="animate-enter-scale" style={stagger(3)}>
              <HeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <div className="relative -rotate-1 overflow-hidden bg-brand-700 py-3.5 text-brand-50" aria-label="Made for trades and service businesses">
        <div className="animate-marquee flex w-max gap-6 font-display text-xl italic">
          {[...TRADES, ...TRADES].map((t, i) => (
            <span key={i} className="flex items-center gap-6" aria-hidden={i >= TRADES.length}>
              {t} <span className="not-italic text-saffron-300">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <p className="text-sm font-semibold tracking-wide text-clay-600 uppercase">How it works</p>
        <h2 className="mt-2 max-w-2xl text-4xl leading-tight font-medium md:text-5xl">
          From <span className="italic">&ldquo;can you do this?&rdquo;</span> to <span className="italic text-brand-700">&ldquo;yes, let&apos;s go&rdquo;</span>.
        </h2>
        <ol className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="lift arch relative bg-surface px-3 pt-8 pb-5 text-center shadow-card ring-1 ring-line/80 sm:px-5 sm:pt-10 sm:pb-6">
              <span className={`blob mx-auto grid h-14 w-14 place-items-center sm:h-16 sm:w-16 ${["bg-clay-100 text-clay-700", "bg-plum-100 text-plum-700", "bg-saffron-100 text-saffron-800", "bg-brand-100 text-brand-700"][i]}`}>
                <Icon name={s.icon} className="h-7 w-7" />
              </span>
              <span className="mt-4 block font-display text-sm text-ink-faint italic">Step {i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold sm:text-xl">{s.title}</h3>
              <p className="mt-1.5 text-[13px] leading-snug text-ink-soft sm:text-sm sm:leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section className="relative overflow-hidden bg-chrome text-chrome-ink">
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div aria-hidden className="blob animate-morph absolute -right-24 -bottom-24 h-80 w-80 bg-clay-500/20 blur-2xl" />
        <div className="relative mx-auto max-w-6xl px-5 py-16 md:py-24">
          <h2 className="max-w-2xl text-4xl leading-tight font-medium md:text-5xl">
            Everything a small team needs to <span className="italic text-saffron-300">win more work.</span>
          </h2>
          <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div key={f.title} className="flex gap-4">
                <span className={`blob grid h-12 w-12 shrink-0 place-items-center ${["bg-brand-500 text-white", "bg-clay-500 text-white", "bg-saffron-400 text-saffron-900", "bg-plum-500 text-white"][i % 4]}`}>
                  <Icon name={f.icon} />
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-chrome-soft">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-saffron-100 px-6 py-14 text-center ring-1 ring-saffron-200 md:py-20">
          <div aria-hidden className="animate-spin-slow absolute -top-32 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[repeating-conic-gradient(var(--color-saffron-300)_0deg_6deg,transparent_6deg_20deg)] opacity-50 [mask-image:radial-gradient(circle,black_45%,transparent_70%)]" />
          <div aria-hidden className="absolute -top-16 left-1/2 h-32 w-32 -translate-x-1/2 rounded-full bg-saffron-400" />
          <div className="relative pt-20">
            <h2 className="text-4xl font-medium md:text-5xl">Your next customer is <span className="italic text-clay-600">already asking.</span></h2>
            <p className="mx-auto mt-4 max-w-md text-ink-soft">Set up your inquiry form today and send your first quote before lunch.</p>
            <ButtonLink href="/register" className="mt-8 min-h-13 px-7 text-base">
              Create your free account <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-ink-soft">
          <Logo />
          <span>Made with care for small businesses that do great work.</span>
        </div>
      </footer>
    </div>
  );
}
