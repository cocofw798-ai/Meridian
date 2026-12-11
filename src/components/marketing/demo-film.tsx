"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "@/components/icons";

/**
 * A short looping "film" of the whole flow, drawn with real UI pieces:
 * a request comes in, a quote goes out, the customer accepts, the invoice is paid.
 * Pauses itself for people who ask their device for reduced motion.
 */

const SCENE_MS = 4800;

const SCENES = [
  { title: "A customer asks", body: "Requests from your website form land in one list, with a reminder to follow up." },
  { title: "Quote in two minutes", body: "Pick a template or type a few lines. Totals and VAT are done for you." },
  { title: "They accept on their phone", body: "Your customer opens a link and taps Accept. You get a ping." },
  { title: "Invoice and get paid", body: "Turn the quote into an invoice in one tap. Mark it paid, or let them pay online." },
] as const;

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const reducedNow = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function In({ i = 0, children, className = "" }: { i?: number; children: ReactNode; className?: string }) {
  return (
    <div className={`film-in ${className}`} style={{ animationDelay: `${150 + i * 380}ms` }}>
      {children}
    </div>
  );
}

function Bar({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-line px-4 py-3">
      <p className="text-sm font-semibold">{label}</p>
      {children}
    </div>
  );
}

function SceneLead() {
  return (
    <>
      <Bar label="Leads">
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">1 new</span>
      </Bar>
      <div className="space-y-3 p-4">
        <In className="rounded-xl border border-line bg-surface p-3 shadow-soft">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 text-xs font-semibold">AV</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Anna de Vries</p>
              <p className="text-xs text-ink-soft">From your website · just now</p>
            </div>
          </div>
          <p className="mt-2 text-sm text-ink-soft">“The kitchen tap is leaking. Could you come this week?”</p>
        </In>
        <In i={1} className="flex items-center gap-2 rounded-xl border border-line bg-muted px-3 py-2 text-sm">
          <Icon name="check" className="h-4 w-4 text-brand-600" strokeWidth={2.5} />
          Follow up today
        </In>
        <In i={2} className="flex h-10 items-center justify-center rounded-lg bg-ink text-sm font-medium text-white">
          Make a quote
        </In>
      </div>
    </>
  );
}

const LINES: Array<[string, string]> = [
  ["Call-out", "€45.00"],
  ["Replace kitchen tap", "€95.00"],
  ["New tap (supplied)", "€89.00"],
];

function SceneQuote() {
  return (
    <>
      <Bar label="New quote">
        <span className="font-mono text-xs text-ink-faint">Q-0042</span>
      </Bar>
      <div className="p-4">
        <p className="text-xs text-ink-soft">For</p>
        <p className="text-sm font-semibold">Anna de Vries</p>
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
          {LINES.map(([d, a], i) => (
            <li key={d} className="film-in flex justify-between px-3 py-2" style={{ animationDelay: `${150 + i * 380}ms` }}>
              <span className="text-ink-soft">{d}</span>
              <span className="tabular-nums">{a}</span>
            </li>
          ))}
        </ul>
        <In i={3} className="mt-3 flex items-center justify-between px-1">
          <span className="text-sm text-ink-soft">Total incl. 21% VAT</span>
          <span className="text-lg font-semibold tabular-nums">€277.09</span>
        </In>
        <In i={4} className="mt-3 flex h-10 items-center justify-center rounded-lg bg-ink text-sm font-medium text-white">
          Send to Anna
        </In>
      </div>
    </>
  );
}

function SceneAccept() {
  return (
    <>
      <Bar label="Quote from Jansen Plumbing" />
      <div className="p-4">
        <div className="rounded-xl border border-line p-3">
          <div className="flex justify-between text-sm">
            <span className="text-ink-soft">Total incl. VAT</span>
            <span className="font-semibold tabular-nums">€277.09</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">Valid until 25 December</p>
        </div>
        <div className="relative mt-4 h-10">
          <span className="film-out absolute inset-0 flex items-center justify-center rounded-lg bg-brand-600 text-sm font-medium text-white" style={{ animationDelay: "1500ms" }}>
            Accept quote
          </span>
          <span className="film-in absolute inset-0 flex items-center justify-center gap-2 rounded-lg border border-brand-200 bg-brand-50 text-sm font-medium text-brand-700" style={{ animationDelay: "1600ms" }}>
            <Icon name="check" className="h-4 w-4" strokeWidth={2.5} /> Accepted
          </span>
          <span aria-hidden className="film-tap absolute top-1/2 left-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink/25" style={{ animationDelay: "1100ms" }} />
        </div>
        <In i={6} className="mt-5 rounded-xl bg-chrome p-3 text-chrome-ink shadow-soft-lg">
          <p className="text-xs text-chrome-soft">Meridian · now</p>
          <p className="mt-0.5 text-sm font-medium">Anna accepted Q-0042</p>
        </In>
      </div>
    </>
  );
}

function ScenePaid() {
  return (
    <>
      <Bar label="Invoice INV-0042">
        <span className="relative inline-block h-5 w-14">
          <span className="film-out absolute inset-0 rounded-full bg-zinc-100 text-center text-xs leading-5 font-medium" style={{ animationDelay: "1700ms" }}>Sent</span>
          <span className="film-in absolute inset-0 rounded-full bg-brand-50 text-center text-xs leading-5 font-medium text-brand-700" style={{ animationDelay: "1800ms" }}>Paid</span>
        </span>
      </Bar>
      <div className="p-4">
        <In className="flex justify-between text-sm">
          <span className="text-ink-soft">Anna de Vries</span>
          <span className="font-semibold tabular-nums">€277.09</span>
        </In>
        <In i={3} className="mt-4 rounded-xl border border-line p-3">
          <p className="text-xs text-ink-soft">Money in this month</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums">€3,412.09</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100">
            <div className="film-grow h-full w-[68%] origin-left rounded-full bg-brand-500" style={{ animationDelay: "1900ms" }} />
          </div>
          <p className="mt-1 text-xs text-ink-soft">68% of your goal</p>
        </In>
      </div>
    </>
  );
}

const VIEWS = [SceneLead, SceneQuote, SceneAccept, ScenePaid];

export function DemoFilm() {
  const reduced = useSyncExternalStore(subscribeMotion, reducedNow, () => false);
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  const playing = !paused && !reduced;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setScene((s) => (s + 1) % SCENES.length), SCENE_MS);
    return () => clearTimeout(t);
  }, [playing, scene]);

  const View = VIEWS[scene];
  return (
    <div className="grid items-center gap-6 md:grid-cols-[1fr_300px] md:gap-12">
      <div>
        <ol className="space-y-2">
          {SCENES.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => setScene(i)}
                aria-current={i === scene ? "step" : undefined}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${i === scene ? "border-line bg-surface shadow-card" : "border-transparent hover:bg-surface/60"}`}
              >
                <span className="flex items-center gap-3">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${i === scene ? "bg-ink text-white" : "bg-zinc-100 text-ink-soft"}`}>{i + 1}</span>
                  <span className="font-semibold tracking-tight">{s.title}</span>
                </span>
                {i === scene && <span className="mt-1.5 block pl-10 text-[15px] leading-relaxed text-ink-soft">{s.body}</span>}
                {i === scene && playing && (
                  <span aria-hidden className="mt-3 ml-10 block h-0.5 overflow-hidden rounded-full bg-zinc-100">
                    <span key={scene} className="film-progress block h-full origin-left bg-ink" style={{ animationDuration: `${SCENE_MS}ms` }} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="mt-3 ml-4 text-sm font-medium text-ink-soft underline decoration-ink/20 underline-offset-2 hover:text-ink"
        >
          {reduced ? "Use the steps to move through it" : paused ? "Play" : "Pause"}
        </button>
      </div>
      <div className="order-first mx-auto w-[280px] md:order-none" aria-hidden>
        <div className="rounded-[2.3rem] bg-gradient-to-b from-zinc-700 to-zinc-900 p-[3px] shadow-soft-lg">
          <div className="rounded-[2.2rem] bg-chrome p-2">
            <div className="h-[380px] overflow-hidden rounded-[1.75rem] bg-surface">
              <div key={scene} className="film-scene">
                <View />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
