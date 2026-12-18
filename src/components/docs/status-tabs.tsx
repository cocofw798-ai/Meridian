"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/lang-provider";
import { cn } from "@/lib/cn";

export type StatusTab = { key: string; label: string; href: string; count?: number; dot?: string };

/** Status filter pills; the dark pill springs to the chosen tab. */
export function StatusTabs({ tabs, active }: { tabs: StatusTab[]; active: string }) {
  const t = useT();
  const refs = useRef(new Map<string, HTMLAnchorElement>());
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const el = refs.current.get(active);
    if (!el) return setPill(null);
    // Measure the list item: the link's own offsetLeft is relative to it, so always 0.
    const item = el.parentElement ?? el;
    setPill({ left: item.offsetLeft - 4, width: item.offsetWidth });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active, tabs.length]);

  return (
    <nav aria-label={t("Filter by status")} className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0" data-demo-allow>
      <ul className="relative inline-flex gap-1 rounded-full bg-muted p-1 ring-1 ring-line">
        {pill ? (
          <span
            aria-hidden
            className="absolute top-1 bottom-1 left-0 rounded-full bg-chrome shadow-card transition-[transform,width] duration-500 ease-[cubic-bezier(.34,1.56,.64,1)]"
            style={{ transform: `translateX(${pill.left}px)`, width: pill.width }}
          />
        ) : null}
        {tabs.map((tab) => {
          const on = tab.key === active;
          return (
            <li key={tab.key} className="relative z-10">
              <Link
                ref={(el) => {
                  if (el) refs.current.set(tab.key, el);
                  else refs.current.delete(tab.key);
                }}
                href={tab.href}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-300",
                  on ? "text-white" : "text-ink-soft hover:text-ink",
                  on && !pill && "bg-chrome",
                )}
              >
                {tab.dot ? <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", tab.dot)} /> : null}
                {t(tab.label)}
                {tab.count !== undefined ? (
                  <span className={cn("rounded-full px-1.5 text-xs tabular-nums transition-colors", on ? "bg-white/15" : "bg-surface")}>{tab.count}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
