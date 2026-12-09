/**
 * A short opening screen, shown once per visit (never on pages customers
 * open). The mark draws itself: the globe, the meridian, then the sun rises
 * to the top. Pure CSS: it fades away on its own and never blocks a tap.
 */
export function Intro() {
  return (
    <div
      aria-hidden
      className="intro pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-canvas print:hidden"
    >
      <div className="flex flex-col items-center gap-5">
        <svg viewBox="0 0 64 64" className="h-20 w-20" fill="none">
          <circle
            className="intro-ring"
            cx="32"
            cy="34"
            r="21"
            stroke="currentColor"
            strokeOpacity=".35"
            strokeWidth="2.5"
            pathLength={1}
            transform="rotate(-90 32 34)"
          />
          <path
            className="intro-line"
            d="M32 13v42"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={1}
          />
          <circle
            className="intro-sun"
            cx="32"
            cy="13"
            r="6.5"
            fill="#e3a634"
          />
        </svg>
        <span className="intro-word font-display text-3xl font-medium tracking-tight">
          Meridian
        </span>
      </div>
      <span className="intro-by absolute inset-x-0 bottom-[max(2.5rem,env(safe-area-inset-bottom))] text-center font-mono text-xs tracking-[0.4em] text-ink-soft uppercase">
        by coco
      </span>
    </div>
  );
}
