"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/lang-provider";
import { cn } from "@/lib/cn";

/** Month / Week, with a pill that springs across when the view changes. */
export function ViewToggle({ view, monthHref, weekHref }: { view: "month" | "week"; monthHref: string; weekHref: string }) {
  const t = useT();
  return (
    <div className="relative grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-semibold ring-1 ring-line" data-demo-allow>
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-surface shadow-card transition-transform duration-500 ease-[cubic-bezier(.34,1.56,.64,1)]"
        style={{ transform: view === "week" ? "translateX(100%)" : undefined }}
      />
      {(
        [
          ["month", "Month", monthHref],
          ["week", "Week", weekHref],
        ] as const
      ).map(([v, label, href]) => (
        <Link
          key={v}
          href={href}
          scroll={false}
          aria-current={view === v ? "page" : undefined}
          className={cn("relative z-10 min-w-16 rounded-full px-3 py-1.5 text-center transition-colors", view === v ? "text-ink" : "text-ink-soft hover:text-ink")}
        >
          {t(label)}
        </Link>
      ))}
    </div>
  );
}
