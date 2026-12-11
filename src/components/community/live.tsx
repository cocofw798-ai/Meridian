"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/cn";
import { markThreadRead } from "@/modules/community/actions";

/** Marks the conversation read once it's on screen, and again when a new message arrives. */
export function MarkRead({ threadId, lastMessageId }: { threadId: string; lastMessageId: string | null }) {
  const router = useRouter();
  useEffect(() => {
    let cancelled = false;
    markThreadRead(threadId).then(() => {
      if (!cancelled) router.refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [threadId, lastMessageId, router]);
  return null;
}

/** Re-fetches the page every few seconds while it's visible, so new messages appear. */
export function AutoRefresh({ seconds = 8 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, seconds]);
  return null;
}

const TABS = [
  { href: "/community", label: "Feed" },
  { href: "/community/people", label: "People" },
  { href: "/community/businesses", label: "Businesses" },
  { href: "/community/profile", label: "My profile" },
];

export function CommunityTabs() {
  return <CommunityTabsView pathname={usePathname()} />;
}

export function CommunityTabsView({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Community" className="flex gap-1 overflow-x-auto">
      {TABS.map((tab) => {
        const active = tab.href === "/community" ? pathname === "/community" : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex min-h-11 shrink-0 items-center rounded-xl px-3.5 text-sm font-semibold transition-colors",
              active ? "bg-ink text-surface shadow-soft-sm" : "text-ink-soft hover:bg-ink/5 hover:text-ink",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
