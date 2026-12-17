import Image from "next/image";
import Link from "next/link";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { CommunityLogo, Logo } from "@/components/logo";
import { PlanCards } from "@/components/billing/plan-cards";
import { EARLY_ACCESS } from "@/lib/plans";
import { Reveal } from "@/components/reveal";
import { DemoFilm } from "@/components/marketing/demo-film";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { stagger } from "@/lib/motion";
import appDesktop from "../../public/landing/app-desktop.jpg";
import appPhone from "../../public/landing/app-phone.jpg";
import quotePhone from "../../public/landing/quote-phone.jpg";
import insidePipeline from "../../public/landing/inside-pipeline.jpg";
import insideSchedule from "../../public/landing/inside-schedule.jpg";
import insideSearch from "../../public/landing/inside-search.jpg";

async function RedirectIfSignedIn() {
  if (await getCurrentUser()) redirect("/organizations");
  return null;
}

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
  {
    q: "What does it cost?",
    a: EARLY_ACCESS
      ? "Nothing for now. Meridian is in early access, so every business gets everything, free. Later there'll be a Free plan (10 quotes and 10 invoices a month) and paid plans: Pro at €15 a month and Team at €39, per business. When paid plans start, you keep everything for 30 more days before anything costs money."
      : "Free is free for good, with 10 quotes and 10 invoices a month. Pro is €15 a month and Team €39, per business. No card to start, and you can cancel any time.",
  },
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
    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-soft shadow-soft-sm">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-brand-400 to-plum-400" />
      {children}
    </p>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mt-5 font-display text-[38px] leading-[1.05] tracking-[-0.04em] sm:text-5xl md:text-6xl">{children}</h2>;
}

/* ---------- Small, real-looking pieces of the product for the feature cards ---------- */

function Feature({
  title,
  body,
  children,
  className,
  mark,
}: {
  title: string;
  body: string;
  children: ReactNode;
  className?: string;
  mark?: ReactNode;
}) {
  return (
    <div className={`spotlight lift flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card ${className ?? ""}`}>
      <div className="p-6 pb-0 sm:p-7 sm:pb-0">
        {mark ? <div className="mb-4">{mark}</div> : null}
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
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
    <div className="w-full rounded-t-2xl border border-b-0 border-line bg-gradient-to-b from-muted to-surface p-4 sm:p-5">
      <div className="rounded-xl border border-line bg-surface p-4 shadow-soft">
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
        <span className="mt-3 flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]">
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
        <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-soft-sm" style={{ opacity: 1 - i * 0.2 }}>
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
    <div className="w-full rounded-t-2xl border border-b-0 border-line bg-gradient-to-b from-muted to-surface p-4 sm:p-5">
      <div className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4 shadow-soft">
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
        <p className="rounded-full bg-brand-50 px-2 py-0.5 text-sm font-medium text-brand-700">+22%</p>
      </div>
      <div className="mt-4 flex h-24 items-end gap-2">
        {bars.map((h, i) => (
          <span
            key={i}
            className={`flex-1 rounded-md bg-gradient-to-t ${i === bars.length - 1 ? "from-brand-600 to-brand-400" : "from-brand-500/15 to-brand-400/35"}`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function MiniForm() {
  return (
    <div className="w-full pb-6 sm:pb-7">
      <div className="flex items-center gap-2 rounded-xl border border-line bg-muted/60 p-1.5 pl-3">
        <Icon name="link" className="h-4 w-4 shrink-0 text-ink-faint" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-soft">…/f/koster-tiling</span>
        <span className="rounded-lg bg-ink px-3 py-1 text-xs font-medium text-surface">Copy</span>
      </div>
      <div className="mt-3 flex gap-2 text-xs text-ink-soft">
        {["Website", "Instagram", "WhatsApp"].map((t) => (
          <span key={t} className="rounded-full border border-line bg-surface px-2.5 py-1 font-medium text-ink">{t}</span>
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
          <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-100 text-brand-700">
            <Icon name="check" className="h-3 w-3" strokeWidth={3} />
          </span>
          {t}
        </li>
      ))}
    </ul>
  );
}

function MiniCommunity() {
  return (
    <div className="grid w-full gap-3 rounded-t-2xl border border-b-0 border-line bg-gradient-to-b from-muted to-surface p-4 sm:grid-cols-[1.4fr_1fr] sm:p-5">
      <div className="rounded-xl border border-line bg-surface p-4 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">SK</span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Sam Koster</p>
            <p className="truncate text-xs text-ink-soft">Owner · bathrooms and kitchens</p>
          </div>
          <span className="ml-auto shrink-0 text-xs whitespace-nowrap text-ink-faint">2 h</span>
        </div>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
          <Icon name="building" className="h-3.5 w-3.5 text-ink-soft" /> At Koster Tiling
        </p>
        <p className="mt-2.5 text-sm leading-relaxed">We do full bathrooms in three days. Looking for a plumber nearby to team up with.</p>
        <span className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium shadow-soft-sm">
          <Icon name="message" className="h-3.5 w-3.5" /> Message
        </span>
      </div>
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-line bg-surface p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-saffron-100 text-xs font-semibold text-saffron-800">PN</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Priya Nair</p>
              <p className="truncate text-xs text-ink-soft">Electrician · solar</p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-2 text-xs text-ink">
            <Icon name="graduation" className="h-4 w-4 text-ink-faint" /> Electrical Engineering, graduated
          </p>
          <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-800 ring-1 ring-brand-200 ring-inset">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Open to work
          </span>
        </div>
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-xs leading-relaxed text-surface">Free Thursday to look at the job?</p>
      </div>
    </div>
  );
}

/* ---------- The page ---------- */

const HERO_LINES = [["Turn", "inquiries", "into"], ["paid", "work."]];
const NOT_ANYMORE = ["No spreadsheets.", "No Word templates.", "No chasing in five apps."];

const delay = (ms: number) => ({ "--d": ms }) as CSSProperties;

const INSIDE = [
  {
    title: "Drag leads to won",
    body: "Your inquiries as cards: New, Contacted, Quoted. Drag one onto Won, on your phone too.",
    cta: "Try the board",
    href: "/demo/pipeline",
    img: insidePipeline,
    alt: "The pipeline board with leads in New, Contacted and Quoted, and Won and Lost on the side",
  },
  {
    title: "Your week, planned",
    body: "Jobs and bookings by month or week, filtered by person, with today's list on the side.",
    cta: "Open the schedule",
    href: "/demo/schedule?view=week",
    img: insideSchedule,
    alt: "The schedule's week view with jobs as coloured blocks",
  },
  {
    title: "Find anything in a second",
    body: "Press Ctrl K or tap search: any customer, quote or invoice, or straight to a new quote.",
    cta: "Try quick search",
    href: "/demo",
    img: insideSearch,
    alt: "Quick search showing a quote and an invoice for “bath”",
  },
];

export default function HomePage() {
  let word = 0;
  return (
    // The strip behind the sticky header starts dark, so it never shows grey.
    <div className="min-h-dvh overflow-x-clip bg-[linear-gradient(var(--color-chrome)_0_4rem,transparent_4rem)]">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      {/* Navigation: dark glass that stays on top */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-chrome/90 text-chrome-ink backdrop-blur-xl">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <Link href="/" aria-label="Meridian home">
            <Logo tone="light" />
          </Link>
          <div className="hidden items-center gap-6 text-sm text-chrome-soft md:flex">
            <a href="#features" className="transition-colors hover:text-white">Features</a>
            <a href="#how" className="transition-colors hover:text-white">How it works</a>
            <a href="#pricing" className="transition-colors hover:text-white">Pricing</a>
            <a href="#faq" className="transition-colors hover:text-white">FAQ</a>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm text-chrome-soft transition-colors hover:bg-white/10 hover:text-white">
              Sign in
            </Link>
            <ButtonLink href="/register" variant="onDark" size="sm">Start free</ButtonLink>
          </div>
        </nav>
      </header>

      {/* Hero: dark, with a slow glow; the headline comes into focus word by word */}
      <section className="relative isolate">
        <div aria-hidden className="hero-panel absolute inset-x-0 top-0 bottom-[150px] -z-10 overflow-hidden bg-chrome md:bottom-[260px]">
          <div className="grid-lines absolute inset-0" />
          <div className="aurora top-[-160px] left-1/2 h-[520px] w-[min(1000px,140vw)] -translate-x-1/2 opacity-45" />
        </div>
        <div className="mx-auto max-w-5xl px-5 pt-14 text-center text-chrome-ink sm:pt-24">
          <Link
            href="/register"
            className="animate-blur-in inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pr-3 pl-1 text-[13px] text-chrome-soft backdrop-blur transition-colors hover:border-white/25 hover:text-white"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 text-white">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-signal" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-signal" />
              </span>
              New
            </span>
            {EARLY_ACCESS ? "Early access: everything included, free" : "Free for everyone. Pro from €15"}
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
          <h1 aria-label={HERO_LINES.map((l) => l.join(" ")).join(" ")} className="mt-7 text-[46px] leading-[1.02] tracking-[-0.05em] sm:text-7xl lg:text-[96px]">
            {HERO_LINES.map((words, line) => (
              <span key={line} aria-hidden className="block">
                {words.map((w) => (
                  <span key={w} className={`build-word mr-[0.2em] pb-[0.08em] last:mr-0 ${line === 1 ? "text-glow" : ""}`} style={delay(100 + word++ * 80)}>
                    {w}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <p className="animate-blur-in mx-auto mt-6 max-w-xl text-lg leading-relaxed text-chrome-soft sm:text-xl" style={stagger(6)}>
            Leads, quotes and invoices in one simple app for small businesses. Send a professional quote in a minute and get the yes on your phone.
          </p>
          <div className="animate-blur-in mt-9 flex flex-col justify-center gap-3 sm:flex-row" style={stagger(7)}>
            <ButtonLink href="/register" variant="onDark" className="min-h-12 px-6 text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/demo" variant="glass" className="min-h-12 px-6 text-base">
              See the live demo
            </ButtonLink>
          </div>
          <ul className="animate-blur-in mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-chrome-soft" style={stagger(8)}>
            {["No credit card", "Set up in minutes", "Works on any phone"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Icon name="check" className="h-3.5 w-3.5 text-signal" strokeWidth={2.5} /> {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Product: leans back, then straightens as it scrolls into view */}
        <div className="animate-blur-in relative mx-auto mt-14 max-w-6xl px-5 sm:mt-20" style={stagger(9)}>
          <div aria-hidden className="absolute inset-x-[10%] top-[6%] bottom-[20%] -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(16_185_129/0.5),rgb(59_102_246/0.25),transparent)] blur-3xl" />
          <div className="tilt-in">
            <div className="relative hidden md:block">
              <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.06] p-2 shadow-soft-lg backdrop-blur">
                <div className="overflow-hidden rounded-2xl border border-line bg-surface">
                  <div className="flex h-10 items-center gap-2 border-b border-line bg-muted/70 px-4">
                    <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
                    <span className="mx-auto rounded-md bg-surface px-10 py-0.5 text-[11px] text-ink-faint ring-1 ring-line">meridian · Home</span>
                  </div>
                  <Image src={appDesktop} alt="The Meridian home screen: sales per month as a line, win rate, the biggest open quotes and money waiting" priority sizes="(min-width: 1152px) 1112px, 100vw" className="block h-auto w-full" />
                </div>
              </div>
              <div className="absolute -right-2 -bottom-16 w-[230px] lg:-right-8">
                <PhoneFrame>
                  <Image src={quotePhone} alt="The quote as a customer sees it, with an Accept button" sizes="230px" className="block h-auto w-full" />
                </PhoneFrame>
              </div>
            </div>
            <div className="mx-auto w-[280px] md:hidden">
              <PhoneFrame>
                <Image src={appPhone} alt="The Meridian home screen on a phone" priority sizes="280px" className="block h-auto w-full" />
              </PhoneFrame>
            </div>
          </div>
        </div>
      </section>

      {/* Who it's for: trades drifting past, edges fading out */}
      <section aria-labelledby="trades" className="mt-20 md:mt-36">
        <h2 id="trades" className="text-center text-sm text-ink-faint">
          Made for people who quote for a living<span className="sr-only">: {TRADES.join(", ")}</span>
        </h2>
        <div aria-hidden className="fade-x mt-6 overflow-hidden">
          <div className="marquee flex w-max">
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex shrink-0 items-center">
                {TRADES.map((t) => (
                  <li key={t} className="flex items-center text-2xl font-semibold tracking-tight text-ink/30 sm:text-4xl">
                    <span className="px-6 sm:px-10">{t}</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-brand-400 to-plum-400" />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal className="max-w-3xl">
          <Eyebrow>Features</Eyebrow>
          <SectionTitle>
            Everything between “how much?” and <span className="text-glow-dark">“paid”.</span>
          </SectionTitle>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-6 md:gap-5">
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
          <Feature
            title="Meet the people behind the work"
            body="A community inside Meridian: say what your business does, list where you studied and worked, find people by trade, town or school, and message them."
            className="md:col-span-6"
            mark={<CommunityLogo />}
          >
            <MiniCommunity />
          </Feature>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:mt-5 md:gap-5 lg:grid-cols-4">
          {EXTRAS.map((x) => (
            <li key={x.title} className="spotlight lift rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-plum-50 text-brand-700 ring-1 ring-ink/5">
                <Icon name={x.icon} className="h-[18px] w-[18px]" />
              </span>
              <h3 className="mt-3.5 text-[15px] font-semibold">{x.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{x.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Inside the app: three screens to try */}
      <section aria-labelledby="inside" className="mx-auto max-w-6xl px-5 pt-24 md:pt-32">
        <Reveal className="max-w-3xl">
          <Eyebrow>Take a look inside</Eyebrow>
          <SectionTitle>
            <span id="inside">Calm screens for busy days.</span>
          </SectionTitle>
        </Reveal>
        <ul className="mt-12 grid gap-4 md:grid-cols-3 md:gap-5">
          {INSIDE.map((x) => (
            <li key={x.title}>
              <Link href={x.href} className="spotlight lift group block h-full overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                <span className="block aspect-[16/10] overflow-hidden border-b border-line bg-muted">
                  <Image src={x.img} alt={x.alt} sizes="(min-width: 768px) 360px, 100vw" className="h-full w-full object-cover object-[60%_0%] transition-transform duration-700 group-hover:scale-[1.03]" />
                </span>
                <span className="block p-5">
                  <span className="block text-[15px] font-semibold">{x.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{x.body}</span>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                    {x.cta} <Icon name="arrowRight" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* The one scroll moment: what you stop doing */}
      <section className="hero-panel relative mt-24 overflow-hidden bg-chrome text-chrome-ink md:mt-32">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div aria-hidden className="aurora right-[-10%] bottom-[-40%] h-[420px] w-[620px] opacity-40" />
        <Reveal className="rise relative mx-auto max-w-6xl px-5 py-20 md:py-28">
          <p className="text-sm text-chrome-soft">What changes</p>
          <p className="mt-5 font-display text-[40px] leading-[1.06] tracking-[-0.045em] sm:text-6xl lg:text-[80px]">
            <span className="sr-only">{`${NOT_ANYMORE.join(" ")} Just paid.`}</span>
            {NOT_ANYMORE.map((line, i) => (
              <span key={line} aria-hidden className="block overflow-hidden pb-[0.06em]">
                <span className="block text-chrome-soft/60 line-through decoration-signal/60 decoration-[0.05em]" style={delay(i * 110)}>
                  {line}
                </span>
              </span>
            ))}
            <span aria-hidden className="block overflow-hidden pb-[0.08em]">
              <span className="text-glow block w-fit" style={delay(NOT_ANYMORE.length * 110 + 80)}>
                Just paid.
              </span>
            </span>
          </p>
        </Reveal>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal className="max-w-3xl">
          <Eyebrow>How it works</Eyebrow>
          <SectionTitle>From first message to money in the bank.</SectionTitle>
        </Reveal>
        <div className="mt-12">
          <DemoFilm />
        </div>
        <div className="mt-5 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-ink/20 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="text-[15px]">
            <span className="font-semibold">Curious what your customer sees?</span> <span className="text-ink-soft">Open an example.</span>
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
                  <Link href={`/demo/quote?lang=${l.code}`} hrefLang={l.code} className="font-medium text-ink underline decoration-ink/20 underline-offset-2 hover:decoration-ink">
                    {l.name}
                  </Link>
                </span>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Reveal className="max-w-2xl">
          <Eyebrow>Pricing</Eyebrow>
          <SectionTitle>Free for everyone. Grow into more.</SectionTitle>
          <p className="mt-5 text-lg leading-relaxed text-ink-soft">
            {EARLY_ACCESS
              ? "Meridian is in early access: every business gets everything below, free. When paid plans start, businesses already on Meridian keep everything for 30 more days."
              : "Start free with no card. Upgrade when the work picks up, cancel any time."}
          </p>
        </Reveal>
        <div className="mt-10">
          <PlanCards
            action={(plan) => (
              <ButtonLink href="/register" variant={plan.id === "pro" ? "signal" : "secondary"} className="min-h-12 w-full text-base">
                {plan.id === "free" ? "Start free" : EARLY_ACCESS ? "Free in early access" : `Start with ${plan.name}`} <Icon name="arrowRight" className="h-4 w-4" />
              </ButtonLink>
            )}
          />
        </div>
        <p className="mt-4 text-sm text-ink-soft">
          {EARLY_ACCESS
            ? "Prices per business, per month, once paid plans start."
            : "Prices per business, per month. Paid plans are switched on from the Plan page once you\u2019re in."}
        </p>
      </section>

      {/* Questions */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pt-24 md:pt-32">
        <Eyebrow>Questions</Eyebrow>
        <SectionTitle>Good to know.</SectionTitle>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-ink-soft transition-[transform,background-color,color] duration-300 group-open:rotate-45 group-open:bg-ink group-open:text-surface">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </summary>
              <p className="-mt-1 pr-12 pb-5 text-[15px] leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final call */}
      <section className="hero-panel relative mt-24 overflow-hidden bg-chrome text-chrome-ink md:mt-32">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div aria-hidden className="aurora top-[30%] left-1/2 h-[380px] w-[min(900px,140vw)] -translate-x-1/2 opacity-40" />
        <Reveal className="relative mx-auto max-w-4xl px-5 py-20 text-center md:py-28">
          <h2 className="font-display text-[40px] leading-[1.04] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
            Your next customer is <span className="text-glow">already asking.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-lg text-lg text-chrome-soft">Set up your inquiry link today and send your first quote before lunch.</p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/register" variant="onDark" className="min-h-12 px-6 text-base">
              Start free <Icon name="arrowRight" className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/demo" variant="glass" className="min-h-12 px-6 text-base">See the live demo</ButtonLink>
          </div>
        </Reveal>
      </section>

      <SiteFooter />
    </div>
  );
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[2.3rem] bg-gradient-to-b from-zinc-700 to-zinc-900 p-[3px] shadow-soft-lg">
      <div className="rounded-[2.2rem] bg-chrome p-2">
        <div className="overflow-hidden rounded-[1.75rem] bg-surface">{children}</div>
      </div>
    </div>
  );
}
