import { cn } from "@/lib/cn";

export type DayPart = "morning" | "afternoon" | "evening";

export function dayPartFor(hour: number): DayPart {
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

/**
 * A little landscape in an arch window: the sun rises in the morning, stands
 * high in the afternoon, and gives way to the moon in the evening.
 * Decorative only.
 */
export function SkyScene({ part, className }: { part: DayPart; className?: string }) {
  const sky =
    part === "morning"
      ? "from-saffron-200 via-clay-100 to-saffron-50"
      : part === "afternoon"
        ? "from-saffron-300 via-saffron-100 to-clay-50"
        : "from-plum-800 via-plum-600 to-clay-400";
  const sunY = part === "morning" ? 62 : part === "afternoon" ? 36 : 40;
  return (
    <div aria-hidden className={cn("arch relative overflow-hidden bg-gradient-to-b", sky, className)}>
      <svg viewBox="0 0 120 150" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMax slice">
        {part === "evening" ? (
          <>
            {[
              [22, 30], [92, 22], [70, 52], [36, 64], [100, 70], [52, 18],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 2 ? 0.9 : 1.3} fill="#fdf6e4" className="animate-ping-soft" style={{ animationDuration: `${2.4 + i * 0.7}s` }} />
            ))}
            <g className="animate-rise">
              <circle cx="60" cy={sunY} r="15" fill="#fdf6e4" />
              <circle cx="67" cy={sunY - 5} r="13" fill="#8b5a77" />
            </g>
          </>
        ) : (
          <g className="animate-rise">
            <g className="animate-spin-slow" style={{ transformOrigin: `60px ${sunY}px` }}>
              {Array.from({ length: 12 }, (_, i) => (
                <rect key={i} x="59" y={sunY - 34} width="2" height="9" rx="1" fill="#e3a634" opacity=".55" transform={`rotate(${i * 30} 60 ${sunY})`} />
              ))}
            </g>
            <circle cx="60" cy={sunY} r="17" fill="#e3a634" />
            <circle cx="60" cy={sunY} r="17" fill="url(#sunGlow)" />
          </g>
        )}
        <defs>
          <radialGradient id="sunGlow" cx=".35" cy=".35" r=".7">
            <stop offset="0" stopColor="#fdf6e4" stopOpacity=".7" />
            <stop offset="1" stopColor="#fdf6e4" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Hills */}
        <path d="M-10 118 C 20 96, 45 100, 70 112 S 115 104, 135 96 V160 H-10Z" fill={part === "evening" ? "#503345" : "#d6744f"} opacity=".9" />
        <path d="M-10 128 C 25 110, 55 122, 80 120 S 120 112, 135 118 V160 H-10Z" fill={part === "evening" ? "#2f4426" : "#7da061"} />
        <path d="M-10 140 C 30 130, 60 138, 90 134 S 125 132, 135 136 V160 H-10Z" fill={part === "evening" ? "#1c2a18" : "#4a6b37"} />
        {/* A tiny sprig, swaying */}
        <g className="animate-sway" style={{ transformOrigin: "98px 132px" }}>
          <path d="M98 132 C 97 124, 99 118, 97 112" stroke={part === "evening" ? "#9fbb84" : "#2f4426"} strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <ellipse cx="94.5" cy="118" rx="3" ry="1.4" transform="rotate(-30 94.5 118)" fill={part === "evening" ? "#9fbb84" : "#3b552d"} />
          <ellipse cx="100" cy="115" rx="3" ry="1.4" transform="rotate(30 100 115)" fill={part === "evening" ? "#9fbb84" : "#3b552d"} />
        </g>
      </svg>
    </div>
  );
}
