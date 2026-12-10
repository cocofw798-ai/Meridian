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
      <circle cx="12" cy="4.5" r="2.6" fill="#34d399" />
    </svg>
  );
}
