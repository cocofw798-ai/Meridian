"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useT } from "@/components/i18n/lang-provider";
import { cn } from "@/lib/cn";

export const NAV_ITEMS: Array<{ key: string; label: string; href: string; icon: IconName }> = [
  { key: "overview", label: "Home", href: "", icon: "home" },
  { key: "leads", label: "Leads", href: "/leads", icon: "leads" },
  { key: "bookings", label: "Bookings", href: "/bookings", icon: "clock" },
  { key: "quotes", label: "Quotes", href: "/quotes", icon: "quote" },
  { key: "invoices", label: "Invoices", href: "/invoices", icon: "receipt" },
  { key: "jobs", label: "Jobs", href: "/jobs", icon: "briefcase" },
  { key: "schedule", label: "Schedule", href: "/schedule", icon: "calendar" },
  { key: "customers", label: "Customers", href: "/customers", icon: "customers" },
  { key: "website", label: "Your page", href: "/website", icon: "globe" },
  { key: "expenses", label: "Expenses", href: "/expenses", icon: "card" },
  { key: "insights", label: "Insights", href: "/insights", icon: "chart" },
  { key: "tax", label: "Tax summary", href: "/tax", icon: "note" },
  { key: "members", label: "Team", href: "/members", icon: "team" },
  { key: "settings", label: "Settings", href: "/settings", icon: "settings" },
  { key: "billing", label: "Plan", href: "/billing", icon: "sparkles" },
  { key: "invite", label: "Invite a business", href: "/invite", icon: "share" },
];

/** Bottom bar on phones: the five everyday places. The rest are in Settings. */
const PHONE_KEYS = new Set(["overview", "leads", "quotes", "invoices", "customers"]);

function useActive(base: string) {
  const pathname = usePathname();
  return (href: string) => (href === "" ? pathname === base : pathname.startsWith(base + href));
}

/** Navigation inside the dark desktop sidebar. */
export function SideNav({ orgId, badges = {} }: { orgId: string; badges?: Record<string, number> }) {
  const base = `/o/${orgId}`;
  const isActive = useActive(base);
  const t = useT();
  return (
    <nav aria-label={t("Main")}>
      <ul className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.key}>
              <Link
                href={base + item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                  active ? "bg-surface text-ink shadow-soft-sm ring-1 ring-line" : "text-ink-soft hover:bg-muted hover:text-ink",
                )}
              >
                <Icon name={item.icon} className={cn("h-[18px] w-[18px]", active ? "text-ink" : "text-ink-faint group-hover:text-ink-soft")} />
                <span className="flex-1">{t(item.label)}</span>
                {badges[item.key] ? (
                  <span className="min-w-5 rounded-full bg-clay-500 px-1.5 text-center text-xs font-semibold text-white tabular-nums">{badges[item.key]}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Bottom tab bar on phones, within thumb reach. */
export function BottomNav({ orgId, badges = {} }: { orgId: string; badges?: Record<string, number> }) {
  const base = `/o/${orgId}`;
  const isActive = useActive(base);
  const t = useT();
  return (
    <nav
      aria-label={t("Main")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      <ul className="grid grid-cols-5">
        {NAV_ITEMS.filter((item) => PHONE_KEYS.has(item.key)).map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.key}>
              <Link
                href={base + item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-ink" : "text-ink-faint",
                )}
              >
                <span className={cn("relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-200", active ? "bg-ink/[.07]" : "")}>
                  <Icon name={item.icon} className="h-5 w-5" />
                  {badges[item.key] ? (
                    <span className="animate-pop absolute -top-1 right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-clay-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular-nums">
                      {badges[item.key] > 9 ? "9+" : badges[item.key]}
                    </span>
                  ) : null}
                </span>
                {t(item.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
