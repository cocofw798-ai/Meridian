import { cn } from "@/lib/cn";

/** Wordmark: a meridian line through a globe. `tone` adapts it to dark chrome. */
export function Logo({ className, tone = "dark", markOnly }: { className?: string; tone?: "dark" | "light"; markOnly?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", tone === "light" ? "text-white" : "text-ink", className)}>
      <span className={cn("grid h-7 w-7 place-items-center rounded-lg", tone === "light" ? "bg-white/10" : "bg-chrome")}>
        <svg viewBox="0 0 24 24" aria-hidden className="h-[18px] w-[18px]" fill="none">
          <circle cx="12" cy="12" r="8.5" stroke="white" strokeOpacity=".35" strokeWidth="1.5" />
          <path d="M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 3.5v17" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>
      {markOnly ? <span className="sr-only">Meridian</span> : "Meridian"}
    </span>
  );
}
