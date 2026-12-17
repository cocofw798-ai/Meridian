import { cn } from "@/lib/cn";

/** Wordmark: a meridian through a globe, the sun at its highest point. `tone` adapts it to dark chrome. */
export function Logo({ className, tone = "dark", markOnly }: { className?: string; tone?: "dark" | "light"; markOnly?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-[18px] font-semibold", tone === "light" ? "text-chrome-ink" : "text-ink", className)}>
      <span className={cn("grid h-7 w-7 place-items-center rounded-lg", tone === "light" ? "bg-white/10" : "bg-chrome")}>
        <LogoMark className="h-[18px] w-[18px]" />
      </span>
      {markOnly ? <span className="sr-only">Meridian</span> : "Meridian"}
    </span>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none">
      <circle cx="12" cy="12.5" r="8" stroke="#ffffff" strokeOpacity=".4" strokeWidth="1.5" />
      <path d="M12 4.5v16" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="4.5" r="2.6" fill="var(--color-signal, #34d399)" />
    </svg>
  );
}

/**
 * Community: the meridian splits into two people, both joined to the sun.
 * Same globe and sun as the Meridian mark. `animated` draws it in: the sun
 * rises, the two lines reach out, the people appear, then a slow pulse.
 */
export function CommunityMark({ className, animated }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn(animated && "community-mark", className)} fill="none" overflow="visible">
      <circle className="cm-orbit" cx="12" cy="12.5" r="8" stroke="#ffffff" strokeOpacity=".4" strokeWidth="1.5" />
      <path className="cm-link" d="M12 4.5 5.07 16.5" pathLength={1} stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <path className="cm-link cm-link-2" d="M12 4.5l6.93 12" pathLength={1} stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <circle className="cm-node" cx="5.07" cy="16.5" r="2" fill="#ffffff" />
      <circle className="cm-node cm-node-2" cx="18.93" cy="16.5" r="2" fill="#ffffff" />
      {animated ? <circle className="cm-ping" cx="12" cy="4.5" r="2.6" fill="var(--color-signal, #34d399)" /> : null}
      <circle className="cm-sun" cx="12" cy="4.5" r="2.6" fill="var(--color-signal, #34d399)" />
    </svg>
  );
}

/** The Community mark on its dark tile with the word, like the Meridian wordmark. */
export function CommunityLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-[17px] font-semibold text-ink", className)}>
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-chrome">
        <CommunityMark className="h-[18px] w-[18px]" />
      </span>
      Community
    </span>
  );
}
