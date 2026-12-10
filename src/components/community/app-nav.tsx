"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { cn } from "@/lib/cn";

const ITEMS: Array<{ href: string; label: string; icon: IconName; match: (p: string) => boolean }> = [
  { href: "/organizations", label: "Businesses", icon: "building", match: (p) => p.startsWith("/organizations") },
  { href: "/community", label: "Community", icon: "community", match: (p) => p.startsWith("/community") },
  { href: "/messages", label: "Messages", icon: "message", match: (p) => p.startsWith("/messages") },
  { href: "/markets", label: "Markets", icon: "trendingUp", match: (p) => p.startsWith("/markets") },
];

/**
 * The sections outside a business. Icons only on phones, with labels from
 * tablet up. `messagesBadge` shows unread conversations.
 */
export function AppNav({ messagesBadge }: { messagesBadge?: ReactNode }) {
  return <AppNavView pathname={usePathname()} messagesBadge={messagesBadge} />;
}

/** The same links without an active state, while the URL is still streaming in. */
export function AppNavView({ pathname, messagesBadge }: { pathname: string; messagesBadge?: ReactNode }) {
  return (
    <nav aria-label="Sections" className="flex items-center gap-0.5">
      {ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            title={item.label}
            className={cn(
              "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-2.5 text-sm font-semibold transition-colors md:px-3",
              active ? "bg-ink/[.06] text-ink" : "text-ink-soft hover:bg-ink/5 hover:text-ink",
            )}
          >
            <Icon name={item.icon} className="h-[18px] w-[18px]" />
            <span className="sr-only md:not-sr-only">{item.label}</span>
            {item.href === "/messages" ? messagesBadge : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Small count bubble on the Messages icon. */
export function UnreadBubble({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="animate-pop absolute top-1 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular-nums md:static md:ring-0">
      <span className="sr-only">, unread: </span>
      {count > 9 ? "9+" : count}
    </span>
  );
}
