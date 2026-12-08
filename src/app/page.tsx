import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

async function RedirectIfSignedIn() {
  if (await getCurrentUser()) redirect("/organizations");
  return null;
}

const FEATURES: Array<{ icon: IconName; title: string; body: string }> = [
  { icon: "leads", title: "Capture every inquiry", body: "A simple form you can share. New requests land straight in your leads." },
  { icon: "customers", title: "Know your customers", body: "Contact details and history in one place, not in five apps." },
  { icon: "team", title: "Work as a team", body: "Invite colleagues with the right access. Your data stays yours." },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>
      <section className="relative overflow-hidden bg-chrome text-white">
        <div aria-hidden className="pointer-events-none absolute -top-32 right-[-10%] h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-5 pt-6 pb-16 md:pb-24">
          <nav className="flex items-center justify-between">
            <Logo tone="light" className="text-lg" />
            <ButtonLink href="/login" variant="onDark" size="sm" className="border-transparent">
              Sign in
            </ButtonLink>
          </nav>
          <div className="mt-14 max-w-2xl md:mt-24">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-chrome-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> For small businesses, 2–20 people
            </p>
            <h1 className="mt-5 text-4xl leading-[1.1] font-semibold tracking-tight md:text-6xl">
              From first inquiry to <span className="text-brand-400">paid work</span>.
            </h1>
            <p className="mt-5 text-lg text-chrome-soft">
              Meridian keeps your leads, customers and team in one calm, secure place, and works beautifully on your phone.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/register" variant="accent">
                Get started free <Icon name="arrowRight" className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/login" variant="onDark">
                I have an account
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-5 py-12 md:grid-cols-3 md:py-16">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-2xl border border-line/80 bg-surface p-5 shadow-card">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon name={f.icon} />
            </span>
            <h2 className="mt-4 font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{f.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
