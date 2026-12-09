import { LogoMark } from "@/components/logo";

/**
 * A short opening screen, shown once per visit (never on pages customers
 * open). Pure CSS: it fades away on its own and never blocks a tap.
 */
export function Intro() {
  return (
    <div aria-hidden className="intro pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-canvas print:hidden">
      <div className="intro-mark flex flex-col items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-chrome shadow-raised">
          <LogoMark className="h-9 w-9" />
        </span>
        <span className="intro-word font-display text-3xl font-medium tracking-tight text-ink">Meridian</span>
      </div>
      <span className="intro-by absolute inset-x-0 bottom-[max(2.5rem,env(safe-area-inset-bottom))] text-center font-mono text-xs tracking-[0.35em] text-ink-soft uppercase">
        by coco
      </span>
    </div>
  );
}
