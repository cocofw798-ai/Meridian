import { cn } from "@/lib/cn";

/** Wordmark: the sun at its highest point, under an arch. `tone` adapts it to dark chrome. */
export function Logo({ className, tone = "dark", markOnly }: { className?: string; tone?: "dark" | "light"; markOnly?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-[19px] font-semibold tracking-tight", tone === "light" ? "text-chrome-ink" : "text-ink", className)}>
      <span className={cn("arch-sm grid h-8 w-7 place-items-center", tone === "light" ? "bg-white/10" : "bg-chrome")}>
        <LogoMark className="h-[20px] w-[20px]" />
      </span>
      {markOnly ? <span className="sr-only">Meridian</span> : "Meridian"}
    </span>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none">
      <path d="M5.5 19.5V11.5a6.5 6.5 0 0 1 13 0v8" stroke="#f6efe3" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="14" r="3.6" fill="#e3a634" />
      <path d="M3.5 19.5h17" stroke="#7da061" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
