import Image from "next/image";
import Link from "next/link";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Reveal } from "@/components/reveal";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { stagger } from "@/lib/motion";
import appDesktop from "../../public/landing/app-desktop.jpg";
import appPhone from "../../public/landing/app-phone.jpg";
import quotePhone from "../../public/landing/quote-phone.jpg";

async function RedirectIfSignedIn() {
  if (await getCurrentUser()) redirect("/organizations");
  return null;
}

const STEPS = [
  { title: "Get the inquiry", body: "Share one link on your site, Instagram or van. Every request lands in your leads." },
  { title: "Send a quote", body: "Tap your saved prices and send it by WhatsApp or email in under a minute." },
  { title: "Get the yes", body: "Your customer accepts from their phone. You see it the moment they do." },
  { title: "Get paid", body: "Turn the yes into an invoice with your payment details in one tap." },
];

const INCLUDED = [
  "Unlimited leads, quotes and invoices",
  "Your own inquiry form link",
  "See when customers open a quote",
  "Signed acceptance and questions on quotes",
  "WhatsApp reminders in one tap",
  "Your logo on everything you send",
  "Customer pages in 5 languages",
  "Spreadsheet export for your accountant",
  "Invite your team",
  "Works on any phone",
];

/** The smaller things that make the day easier, shown as a grid of tiles. */
const EXTRAS: Array<{ icon: IconName; title: string; body: string }> = [
  { icon: "message", title: "Questions on the quote", body: "Customers ask right on the quote. You answer from the app." },
  { icon: "pencil", title: "Signed with their name", body: "Accepting asks for their full name, saved with the date." },
  { icon: "send", title: "WhatsApp reminders", body: "One tap sends a friendly nudge about a quote or an unpaid invoice." },
  { icon: "image", title: "Your logo", body: "On every quote, invoice and contact form you send." },
  { icon: "globe", title: "Their language", body: "Customers read your quote in English, Dutch, German, French or Spanish." },
  { icon: "download", title: "Ready for your accountant", body: "A year of invoices as a spreadsheet, with VAT split per rate." },
  { icon: "search", title: "Find anything", body: "Search customers, quotes and invoices by name, number or phone." },
  { icon: "qr", title: "Scan to pay", body: "Euro invoices show a QR code many banking apps can scan, amount filled in." },
];

const DEMO_LANGUAGES = [
  { code: "nl", name: "Nederlands" },
  { code: "de", name: "Deutsch" },
  { code: "fr", name: "Français" },
  { code: "es", name: "Español" },
];

const FAQ: Array<{ q: string; a: string }> = [
  { q: "Do my customers need an app or an account?", a: "No. They get a link by WhatsApp or email, see a clear quote in their browser and accept it with one tap." },
  { q: "Does it work on iPhone and Android?", a: "Yes, in any modern browser. You can add Meridian to your home screen so it opens like an app." },
  { q: "What does it cost?", a: "Nothing while we're in early access, and you don't need a card to start." },
  { q: "Is my data safe?", a: "Each business's data is kept separate at the database level, and those rules are tested automatically on every change. The database is hosted in the EU." },
  { q: "Can I use my own prices and VAT?", a: "Yes. Save the prices you use often, set the tax per line, and quotes and invoices add it up for you." },
  { q: "What happens after a customer says yes?", a: "You see it straight away. One tap turns the accepted quote into an invoice with your payment details and due date." },
  {
    q: "Can my customers read it in their own language?",
    a: "Yes. Quote, invoice and contact pages follow the language of your customer's phone: English, Dutch, German, French or Spanish. Your own lines and notes stay as you wrote them.",
  },
  {
    q: "How do my customers pay?",
    a: "By bank transfer to the details you set. Invoices in euros also show a QR code that many European banking apps can scan, with the amount and invoice number filled in. Card payments aren't built in yet.",
  },
  { q: "Can I give the numbers to my accountant?", a: "Yes. Download a year of invoices as a spreadsheet (CSV), with VAT split per rate, and your full customer list." },
];

const TRADES = ["Tilers", "Painters", "Gardeners", "Electricians", "Cleaners", "Photographers", "Carpenters", "Studios"];

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase">
      <span aria-hidden className="h-2.5 w-2.5 border-2 border-ink bg-signal" />
      {children}
    </p>
  );
}

/* ---------- Small, real-looking pieces of the product for the feature cards ---------- */

function Feature({ title, body, children, className }: { title: string; body: string; children: ReactNode; className?: string }) {
  return (
    <div className={`lift flex flex-col overflow-hidden rounded-2xl border-2 border-ink bg-surface shadow-card ${className ?? ""}`}>
      <div className="p-6 pb-0 sm:p-7 sm:pb-0">
        <h3 className="font-display text-xl leading-tight uppercase">{title}</h3>
        <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-soft">{body}</p>
      </div>
      <div className="mt-6 flex flex-1 items-end px-6 sm:px-7">{children}</div>
    </div>
  );
}

function MiniQuote() {
  const lines: Array<[string, string]> = [
    ["Labour, 24 h", "€1,080.00"],
    ["Wall and floor tiles", "€721.50"],
    ["Walk-in shower set", "€649.00"],
  ];
  return (
    <div className="w-full rounded-t-xl border-2 border-b-0 border-ink bg-canvas p-4 sm:p-5">
      <div className="rounded-lg border-2 border-ink bg-surface p-4 shadow-hard">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-semibold">Bathroom renovation</p>
          <p className="font-mono text-xs text-ink-faint">Q-0042</p>
        </div>
        <ul className="mt-3 divide-y divide-line text-sm">
          {lines.map(([d, a]) => (
            <li key={d} className="flex justify-between py-2 text-ink-soft">
              <span>{d}</span>
              <span className="text-ink tabular-nums">{a}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex items-center justify-between border-t border-line pt-3">
          <span className="text-sm text-ink-soft">Total incl. VAT</span>
          <span className="text-lg font-semibold tabular-nums">€4,850.00</span>
        </div>
        <span className="mt-3 flex h-10 items-center justify-center gap-2 rounded-lg border-2 border-ink bg-signal text-sm font-semibold text-ink">
          <Icon name="check" className="h-4 w-4" strokeWidth={2.5} /> Accept quote
        </span>
      </div>
    </div>
  );
}

function MiniActivity() {
  const items: Array<{ icon: IconName; tone: string; text: ReactNode; time: string }> = [
    { icon: "check", tone: "bg-brand-50 text-brand-700", text: <><b className="font-semibold">Lisa</b> accepted your quote</>, time: "now" },
    { icon: "eye", tone: "bg-saffron-50 text-saffron-700", text: <><b className="font-semibold">Tom</b> opened your quote 3×</>, time: "2 h" },
    { icon: "leads", tone: "bg-clay-50 text-clay-700", text: <><b className="font-semibold">Sarah</b> sent an inquiry</>, time: "5 h" },
  ];
  return (
    <ul className="w-full space-y-2 pb-6 sm:pb-7">
      {items.map((it, i) => (
        <li key={i} className="flex items-center gap-3 rounded-xl border-2 border-ink bg-surface p-3" style={{ opacity: 1 - i * 0.18 }}>
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${it.tone}`}>
            <Icon name={it.icon} className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm">{it.text}</span>
          <span className="text-xs text-ink-faint">{it.time}</span>
        </li>
      ))}
    </ul>
  );
}

function MiniInvoice() {
  return (
    <div className="w-full rounded-t-xl border-2 border-b-0 border-ink bg-canvas p-4 sm:p-5">
      <div className="flex items-center gap-4 rounded-lg border-2 border-ink bg-surface p-4 shadow-hard">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-ink-soft">
          <Icon name="receipt" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">INV-0012 · Garden wall</p>
          <p className="text-xs text-ink-soft">Tom Bakker · due 14 days</p>
        </div>
        <div className="text-right">
          <p className="font-semibold tabular-nums">€980.00</p>
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Paid
          </span>
        </div>
      </div>
    </div>
  );
}

function MiniMonth() {
  const bars = [34, 56, 48, 73, 82, 100];
  return (
    <div className="w-full pb-6 sm:pb-7">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-3xl tabular-nums">€6,150</p>
        <p className="text-sm font-medium text-brand-700">+22%</p>
      </div>
      <div className="mt-4 flex h-24 items-end gap-2">
        {bars.map((h, i) => (
          <span key={i} className={`flex-1 border-2 border-ink ${i === bars.length - 1 ? "bg-signal" : "bg-surface"}`} style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

function MiniForm() {
  return (
    <div className="w-full pb-6 sm:pb-7">
      <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-canvas p-1.5 pl-3">
        <Icon name="link" className="h-4 w-4 shrink-0 text-ink-faint" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-soft">…/f/koster-tiling</span>
        <span className="rounded-md border-2 border-ink bg-signal px-3 py-1 text-xs font-semibold">Copy</span>
      </div>
      <div className="mt-3 flex gap-2 text-xs text-ink-soft">
        {["Website", "Instagram", "WhatsApp"].map((t) => (
          <span key={t} className="rounded-md border-2 border-ink px-2.5 py-1 font-medium text-ink">{t}</span>
        ))}
      </div>
    </div>
  );
}

function MiniPrivacy() {
  return (
    <ul className="w-full space-y-2.5 pb-6 text-sm sm:pb-7">
      {["Your data is only visible to your team", "Roles for owners, admins and staff", "Database hosted in the EU"].map((t) => (
        <li key={t} className="flex items-center gap-2.5">
          <span className="grid h-5 w-5 place-items-center rounded-sm border-2 border-ink bg-brand-400 text-ink">
            <Icon name="check" className="h-3 w-3" strokeWidth={3} />
          </span>
          {t}
        </li>
      ))}
    </ul>
  );
}

/* ---------- The page ---------- */

const HERO_LINES = ["Turn inquiries", "into", "paid work."];
const NOT_ANYMORE = ["No spreadsheets.", "No Word templates.", "No chasing in five apps."];

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b-2 border-ink bg-canvas/90 backdrop-blur-lg">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <Link href="/" aria-label="Meridian home">
            <Logo />
          </Link>
          <div className="hidden items-center gap-6 font-mono text-xs tracking-[0.15em] uppercase md:flex">
            <a href="#features" className="hover:underline hover:decoration-2 hover:underline-offset-4">Features</a>
            <a href="#how" className="hover:underline hover:decoration-2 hover:underline-offset-4">How it works</a>
            <a href="#pricing" className="hover:underline hover:decoration-2 hover:underline-offset-4">Pricing</a>
            <a href="#faq" className="hover:underline hover:decoration-2 hover:underline-offset-4">FAQ</a>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
            <ButtonLink href="/register" variant="signal" size="sm">Start free</ButtonLink>
          </div>
        </nav>
      </header>

      {/* Hero: the headline rises into place once, on load */}
      <section className="relative">
        <div className="mx-auto max-w-6xl px-5 pt-10 sm:pt-16">
          <Link
            href="/register"
            className="animate-enter inline-flex items-center gap-2 rounded-md border-2 border-ink bg-surface py-1 pr-3 pl-1 font-mono text-[11px] tracking-[0.15em] uppercase shadow-hard-sm transition-transform hover:-translate-y-px"
          >
            <span className="rounded-sm bg-signal px-1.5 py-0.5">New</span>
            Free during early access
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
          <h1 aria-label={HERO_LINES.join(" ")} className="mt-6 text-[52px] leading-[0.86] uppercase sm:text-[88px] lg:text-[120px]">
            {HERO_LINES.map((line, i) => (
              <span key={line} aria-hidden className="build-line block overflow-hidden pb-[0.05em]">
                <span
                  className={i === HERO_LINES.length - 1 ? "inline-block bg-signal px-[0.12em]" : "block"}
                  style={{ "--d": 120 + i * 130 } as CSSProperties}
                >
                  {line}
                </span>
              </span>
            ))}
          </h1>
          <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <p className="animate-enter max-w-xl text-lg leading-relaxed sm:text-xl" style={stagger(4)}>
              Leads, quotes and invoices in one simple app for small businesses. Send a professional quote in a minute and get the yes on your phone.
            </p>
            <div className="animate-enter flex flex-col gap-3 sm:flex-row" style={stagger(5)}>
              <ButtonLink href="/register" variant="signal" className="min-h-13 px-7 text-base">
                Start free <Icon name="arrowRight" className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" className="min-h-13 px-7 text-base">
                See the live demo
              </ButtonLink>
            </div>
          </div>
          <p className="animate-enter mt-6 font-mono text-xs tracking-[0.12em] text-ink-soft uppercase" style={stagger(6)}>
            No credit card · Set up in minutes · Works on any phone
          </p>
        </div>

        {/* Product */}
        <div className="animate-enter-scale relative mx-auto mt-12 max-w-6xl px-5 sm:mt-16" style={stagger(7)}>
          {/* Desktop: the app in a window, the customer's quote on a phone */}
          <div className="relative hidden md:block">
            <div className="overflow-hidden rounded-2xl border-2 border-ink bg-surface shadow-[12px_12px_0_0_var(--color-ink)]">
              <div className="flex h-10 items-center gap-2 border-b-2 border-ink bg-surface px-4">
                <span className="h-3 w-3 border-2 border-ink bg-signal" />
                <span className="h-3 w-3 border-2 border-ink" />
                <span className="h-3 w-3 border-2 border-ink" />
                <span className="mx-auto font-mono text-[11px] tracking-[0.2em] uppercase">Meridian · Home</span>
              </div>
              <Image src={appDesktop} alt="The Meridian home screen: this month's sales against the goal, money waiting and today's follow-ups" priority sizes="(min-width: 1152px) 1112px, 100vw" className="block h-auto w-full" />
            </div>
            <div className="absolute -right-2 -bottom-16 w-[230px] lg:-right-8">
              <PhoneFrame>
                <Image src={quotePhone} alt="The quote as a customer sees it, with an Accept button" sizes="230px" className="block h-auto w-full" />
              </PhoneFrame>
            </div>
          </div>
          {/* Phone */}
          <div className="mx-auto w-[280px] md:hidden">
            <PhoneFrame>
              <Image src={appPhone} alt="The Meridian home screen on a phone" priority sizes="280px" className="block h-auto w-full" />
            </PhoneFrame>
          </div>
        </div>
      </section>

      {/* Who it's for: a tilted band of trades */}
      <section aria-labelledby="trades" className="mt-24 overflow-hidden py-6 md:mt-36">
        <h2 id="trades" className="sr-only">Made for people who quote for a living: {TRADES.join(", ")}</h2>
        <div className="-mx-[5%] w-[110%] -rotate-2 border-y-2 border-ink bg-signal py-3 sm:py-4">
          <div aria-hidden className="marquee flex w-max">
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex shrink-0 items-center">
                {TRADES.map((t) => (
                  <li key={t} className="flex items-center font-display text-3xl uppercase sm:text-5xl">
                    <span className="px-5 sm:px-8">{t}</span>
                    <span className="text-xl sm:text-3xl">✱</span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 md:pt-28">
        <div className="max-w-3xl">
          <Eyebrow>Features</Eyebrow>
          <h2 className="mt-4 font-display text-[40px] leading-[0.92] uppercase md:text-6xl">Everything between “how much?” and “paid”.</h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-6">
          <Feature title="Quotes your customers say yes to" body="Clear lines, VAT and a total they understand. They open a link and accept with one tap, no app or login." className="md:col-span-4">
            <MiniQuote />
          </Feature>
          <Feature title="Know where everyone is" body="See who opened your quote, who said yes and who's new." className="md:col-span-2">
            <MiniActivity />
          </Feature>
          <Feature title="One link for every inquiry" body="Put it on your website, Instagram or van. Requests land in your leads." className="md:col-span-2">
            <MiniForm />
          </Feature>
          <Feature title="Invoices in one tap" body="Turn an accepted quote into an invoice with your payment details and due date, and see what's still owed." className="md:col-span-4">
            <MiniInvoice />
          </Feature>
          <Feature title="Your month at a glance" body="What you've won, what's waiting and how you compare to last month." className="md:col-span-3">
            <MiniMonth />
          </Feature>
          <Feature title="Private by design" body="Built for teams, with each business's data kept apart." className="md:col-span-3">
            <MiniPrivacy />
          </Feature>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {EXTRAS.map((x) => (
            <li key={x.title} className="lift rounded-2xl border-2 border-ink bg-surface p-4 shadow-card sm:p-5">
              <span className="grid h-9 w-9 place-items-center rounded-md border-2 border-ink bg-signal">
                <Icon name={x.icon} className="h-[18px] w-[18px]" />
              </span>
              <h3 className="mt-3.5 text-[15px] font-bold">{x.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{x.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* The one scroll moment: what you stop doing */}
      <section className="mt-24 bg-chrome text-chrome-ink md:mt-32">
        <Reveal className="rise mx-auto max-w-6xl px-5 py-16 md:py-24">
          <p className="font-mono text-xs tracking-[0.2em] text-chrome-soft uppercase">What changes</p>
          <p aria-label={`${NOT_ANYMORE.join(" ")} Just paid.`} className="mt-5 font-display text-[38px] leading-[0.95] uppercase sm:text-6xl lg:text-[84px]">
            {NOT_ANYMORE.map((line, i) => (
              <span key={line} aria-hidden className="block overflow-hidden pb-[0.05em]">
                <span className="block text-chrome-soft line-through decoration-signal decoration-[0.08em]" style={{ "--d": i * 110 } as CSSProperties}>
                  {line}
                </span>
              </span>
            ))}
            <span aria-hidden className="block overflow-hidden pb-[0.05em]">
              <span className="block text-signal" style={{ "--d": NOT_ANYMORE.length * 110 + 80 } as CSSProperties}>
                Just paid.
              </span>
            </span>
          </p>
        </Reveal>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 md:pt-28">
        <div className="max-w-3xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-4 font-display text-[40px] leading-[0.92] uppercase md:text-6xl">From first message to money in the bank.</h2>
        </div>
        <ol className="mt-12 grid gap-0.5 overflow-hidden rounded-2xl border-2 border-ink bg-ink shadow-card sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="group bg-surface p-5 sm:p-7">
              <span className="text-outline block font-display text-7xl leading-none transition-colors duration-200 group-hover:text-signal">0{i + 1}</span>
              <h3 className="mt-6 font-display text-xl uppercase">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-col items-start gap-4 rounded-2xl border-2 border-dashed border-ink p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px]">
            <span className="font-bold">Curious what your customer sees?</span> <span className="text-ink-soft">Open an example.</span>
          </p>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap gap-3 sm:justify-end">
              <ButtonLink href="/demo/quote" variant="secondary" size="sm">
                Example quote <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </ButtonLink>
              <ButtonLink href="/demo/invoice" variant="secondary" size="sm">
                Example invoice <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </ButtonLink>
            </div>
            <p className="text-sm text-ink-soft">
              Also in{" "}
              {DEMO_LANGUAGES.map((l, i) => (
                <span key={l.code}>
                  {i ? " · " : ""}
                  <Link href={`/demo/quote?lang=${l.code}`} hrefLang={l.code} className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2 hover:decoration-ink">
                    {l.name}
                  </Link>
                </span>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 md:pt-28">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-center">
          <div>
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="mt-4 font-display text-[40px] leading-[0.92] uppercase md:text-6xl">Free while we’re in early access.</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">Use everything with your real customers. No card, no trial clock.</p>
          </div>
          <div className="rounded-3xl border-2 border-ink bg-surface p-6 shadow-[10px_10px_0_0_var(--color-ink)] sm:p-8">
            <div className="flex items-end gap-3">
              <span className="bg-signal px-2 font-display text-8xl leading-[0.9]">€0</span>
              <span className="pb-2 font-mono text-xs tracking-[0.15em] text-ink-soft uppercase">during early access</span>
            </div>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {INCLUDED.map((t) => (
                <li key={t} className="flex gap-2.5 text-[15px] leading-snug">
                  <span className="mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-sm border-2 border-ink bg-brand-400">
                    <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <ButtonLink href="/register" variant="signal" className="mt-8 min-h-13 w-full text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Questions */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pt-20 md:pt-28">
        <Eyebrow>Questions</Eyebrow>
        <h2 className="mt-4 font-display text-[40px] leading-[0.92] uppercase md:text-6xl">Good to know.</h2>
        <div className="mt-10 space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-xl border-2 border-ink bg-surface shadow-hard-sm open:shadow-hard">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 text-[16px] font-semibold sm:px-5 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 border-ink transition-transform duration-300 group-open:rotate-45 group-open:bg-signal">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </summary>
              <p className="-mt-1 px-4 pr-14 pb-5 text-[15px] leading-relaxed text-ink-soft sm:px-5">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final call */}
      <section className="mt-24 border-y-2 border-ink bg-signal md:mt-32">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <h2 className="max-w-4xl font-display text-[44px] leading-[0.9] uppercase sm:text-7xl lg:text-[96px]">Your next customer is already asking.</h2>
          <p className="mt-6 max-w-lg text-lg">Set up your inquiry link today and send your first quote before lunch.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/register" className="min-h-13 px-7 text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/demo" variant="secondary" className="min-h-13 px-7 text-base">See the live demo</ButtonLink>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[2.2rem] border-2 border-ink bg-ink p-2 shadow-[10px_10px_0_0_var(--color-signal)]">
      <div className="overflow-hidden rounded-[1.75rem] bg-surface">{children}</div>
    </div>
  );
}
