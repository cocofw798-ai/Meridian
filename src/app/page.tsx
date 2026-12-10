import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Reveal } from "@/components/reveal";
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
  return <p className="text-sm font-semibold text-brand-700">{children}</p>;
}

/* ---------- Small, real-looking pieces of the product for the feature cards ---------- */

function Feature({ title, body, children, className }: { title: string; body: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border border-line bg-surface ${className ?? ""}`}>
      <div className="p-6 pb-0 sm:p-7 sm:pb-0">
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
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
    <div className="w-full rounded-t-xl border border-b-0 border-line bg-canvas p-4 sm:p-5">
      <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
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
        <span className="mt-3 flex h-10 items-center justify-center gap-2 rounded-lg bg-ink text-sm font-semibold text-white">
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
        <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-card" style={{ opacity: 1 - i * 0.18 }}>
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
    <div className="w-full rounded-t-xl border border-b-0 border-line bg-canvas p-4 sm:p-5">
      <div className="flex items-center gap-4 rounded-lg border border-line bg-surface p-4 shadow-card">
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
        <p className="text-2xl font-semibold tracking-tight tabular-nums">€6,150</p>
        <p className="text-sm font-medium text-brand-700">+22%</p>
      </div>
      <div className="mt-4 flex h-24 items-end gap-2">
        {bars.map((h, i) => (
          <span key={i} className={`flex-1 rounded-t-md rounded-b-sm ${i === bars.length - 1 ? "bg-brand-500" : "bg-ink/[.08]"}`} style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

function MiniForm() {
  return (
    <div className="w-full pb-6 sm:pb-7">
      <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas p-1.5 pl-3">
        <Icon name="link" className="h-4 w-4 shrink-0 text-ink-faint" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-soft">…/f/koster-tiling</span>
        <span className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white">Copy</span>
      </div>
      <div className="mt-3 flex gap-2 text-xs text-ink-soft">
        {["Website", "Instagram", "WhatsApp"].map((t) => (
          <span key={t} className="rounded-full border border-line px-2.5 py-1">{t}</span>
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
          <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="check" className="h-3 w-3" strokeWidth={3} />
          </span>
          {t}
        </li>
      ))}
    </ul>
  );
}

/* ---------- The page ---------- */

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-surface">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-surface/80 backdrop-blur-lg">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <Link href="/" aria-label="Meridian home">
            <Logo />
          </Link>
          <div className="hidden items-center gap-6 text-sm text-ink-soft md:flex">
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#pricing" className="hover:text-ink">Pricing</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
            <ButtonLink href="/register" size="sm">Start free</ButtonLink>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[640px] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(16_185_129/0.10),transparent_70%)]" />
        <div className="relative mx-auto max-w-6xl px-5 pt-16 text-center sm:pt-24">
          <Link
            href="/register"
            className="animate-enter inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3 pl-1 text-sm text-ink-soft shadow-card hover:border-ink-faint/40"
          >
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">New</span>
            Free during early access
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
          <h1 className="animate-enter mx-auto mt-6 max-w-4xl text-balance text-[42px] leading-[1.02] sm:text-6xl lg:text-[76px]" style={stagger(1)}>
            Turn inquiries into <span className="text-brand-600">paid work.</span>
          </h1>
          <p className="animate-enter mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft sm:text-xl" style={stagger(2)}>
            Leads, quotes and invoices in one simple app for small businesses. Send a professional quote in a minute and get the yes on your phone.
          </p>
          <div className="animate-enter mt-9 flex flex-col justify-center gap-3 sm:flex-row" style={stagger(3)}>
            <ButtonLink href="/register" className="min-h-12 px-7 text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/demo" variant="secondary" className="min-h-12 px-7 text-base">
              See the live demo
            </ButtonLink>
          </div>
          <p className="animate-enter mt-5 text-sm text-ink-faint" style={stagger(4)}>
            No credit card · Set up in minutes · Works on any phone
          </p>
        </div>

        {/* Product */}
        <div className="animate-enter-scale relative mx-auto mt-14 max-w-6xl px-5 sm:mt-20" style={stagger(5)}>
          {/* Desktop: the app in a browser window, the customer's quote on a phone */}
          <div className="relative hidden md:block">
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_40px_100px_-30px_rgb(17_17_17/0.35)]">
              <div className="flex h-10 items-center gap-2 border-b border-line bg-canvas px-4">
                <span className="h-3 w-3 rounded-full bg-ink/10" />
                <span className="h-3 w-3 rounded-full bg-ink/10" />
                <span className="h-3 w-3 rounded-full bg-ink/10" />
                <span className="mx-auto rounded-md bg-surface px-16 py-1 text-xs text-ink-faint ring-1 ring-line">Meridian · Home</span>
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

      {/* Who it's for */}
      <section className="mx-auto max-w-6xl px-5 pt-20 md:pt-32">
        <p className="text-center text-sm text-ink-faint">Made for people who quote for a living</p>
        <ul className="mx-auto mt-4 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-[15px] font-medium text-ink-soft">
          {TRADES.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal className="max-w-2xl">
          <Eyebrow>Features</Eyebrow>
          <h2 className="mt-3 font-display text-4xl leading-[1.08] md:text-5xl">Everything between “how much?” and “paid”.</h2>
          <p className="mt-4 text-lg text-ink-soft">No spreadsheets, no Word templates, no chasing in five different apps.</p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <Reveal className="md:col-span-4">
            <Feature title="Quotes your customers say yes to" body="Clear lines, VAT and a total they understand. They open a link and accept with one tap, no app or login." className="h-full">
              <MiniQuote />
            </Feature>
          </Reveal>
          <Reveal className="md:col-span-2" delay={80}>
            <Feature title="Know where everyone is" body="See who opened your quote, who said yes and who's new." className="h-full">
              <MiniActivity />
            </Feature>
          </Reveal>
          <Reveal className="md:col-span-2">
            <Feature title="One link for every inquiry" body="Put it on your website, Instagram or van. Requests land in your leads." className="h-full">
              <MiniForm />
            </Feature>
          </Reveal>
          <Reveal className="md:col-span-4" delay={80}>
            <Feature title="Invoices in one tap" body="Turn an accepted quote into an invoice with your payment details and due date, and see what's still owed." className="h-full">
              <MiniInvoice />
            </Feature>
          </Reveal>
          <Reveal className="md:col-span-3">
            <Feature title="Your month at a glance" body="What you've won, what's waiting and how you compare to last month." className="h-full">
              <MiniMonth />
            </Feature>
          </Reveal>
          <Reveal className="md:col-span-3" delay={80}>
            <Feature title="Private by design" body="Built for teams, with each business's data kept apart." className="h-full">
              <MiniPrivacy />
            </Feature>
          </Reveal>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {EXTRAS.map((x, i) => (
            <li key={x.title}>
              <Reveal delay={(i % 4) * 60} className="h-full rounded-2xl border border-line bg-surface p-4 sm:p-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={x.icon} className="h-[18px] w-[18px]" />
                </span>
                <h3 className="mt-3.5 text-[15px] font-semibold tracking-tight">{x.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{x.body}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 font-display text-4xl leading-[1.08] md:text-5xl">From first message to money in the bank.</h2>
        </Reveal>
        <ol className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Reveal delay={i * 70} className="h-full rounded-2xl border border-line bg-canvas p-4 sm:p-6">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-sm font-semibold text-white">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
        <Reveal className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px]">
            <span className="font-semibold">Curious what your customer sees?</span> <span className="text-ink-soft">Open an example.</span>
          </p>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2 sm:justify-end">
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
                  <Link href={`/demo/quote?lang=${l.code}`} hrefLang={l.code} className="font-medium text-brand-700 hover:underline">
                    {l.name}
                  </Link>
                </span>
              ))}
            </p>
          </div>
        </Reveal>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal className="grid gap-10 rounded-3xl border border-line bg-canvas p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:p-14">
          <div>
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="mt-3 font-display text-4xl leading-[1.08] md:text-5xl">Free while we’re in early access.</h2>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-soft">Use everything with your real customers. No card, no trial clock.</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-5xl leading-none font-semibold tracking-tight">€0</span>
              <span className="text-ink-soft">during early access</span>
            </div>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {INCLUDED.map((t) => (
                <li key={t} className="flex gap-2.5 text-[15px] leading-snug">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={2.5} /> {t}
                </li>
              ))}
            </ul>
            <ButtonLink href="/register" className="mt-8 min-h-12 w-full text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
          </div>
        </Reveal>
      </section>

      {/* Questions */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal>
          <Eyebrow>Questions</Eyebrow>
          <h2 className="mt-3 font-display text-4xl leading-[1.08] md:text-5xl">Good to know.</h2>
        </Reveal>
        <Reveal className="mt-10 divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-ink-soft transition-transform duration-300 group-open:rotate-45">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </summary>
              <p className="-mt-1 pr-12 pb-5 text-[15px] leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </Reveal>
      </section>

      {/* Final call */}
      <section className="mx-auto max-w-6xl px-5 py-24 md:py-32">
        <Reveal className="hero-panel relative overflow-hidden rounded-3xl bg-chrome px-6 py-14 text-center text-chrome-ink sm:px-12 sm:py-20">
          <h2 className="mx-auto max-w-2xl font-display text-4xl leading-[1.08] md:text-5xl">Your next customer is already asking.</h2>
          <p className="mx-auto mt-4 max-w-lg text-lg text-chrome-soft">Set up your inquiry link today and send your first quote before lunch.</p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/register" variant="secondary" className="min-h-12 border-transparent px-7 text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/demo" variant="onDark" className="min-h-12 px-7 text-base">See the live demo</ButtonLink>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo />
            <p className="mt-2">Leads, quotes and invoices for small businesses.</p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/demo" className="hover:text-ink">Live demo</Link>
            <Link href="/demo/quote" className="hover:text-ink">Example quote</Link>
            <Link href="/demo/invoice" className="hover:text-ink">Example invoice</Link>
            <Link href="/login" className="hover:text-ink">Sign in</Link>
            <Link href="/register" className="hover:text-ink">Start free</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[2.4rem] bg-ink p-2 shadow-[0_30px_80px_-20px_rgb(17_17_17/0.45)]">
      <div className="overflow-hidden rounded-[1.9rem] bg-surface">{children}</div>
    </div>
  );
}
