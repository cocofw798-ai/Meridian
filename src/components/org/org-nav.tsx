"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "@/components/icons";
import { useT } from "@/components/i18n/lang-provider";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/cn";
import { LiquidTab } from "./liquid-tab";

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

/** Bottom bar on phones: the five everyday places. Everything is in the menu. */
const PHONE_KEYS = ["overview", "leads", "quotes", "invoices", "customers"];

/** Links outside the business: same in the sidebar footer and the phone menu. */
const EXTRA: Array<{ label: string; href: string; icon: IconName }> = [
  { label: "Community", href: "/community", icon: "community" },
  { label: "Messages", href: "/messages", icon: "message" },
];

function useActiveKey(base: string): string | null {
  const pathname = usePathname();
  // The longest match wins, so /o/x/quotes is Quotes, not Home.
  let best: string | null = null;
  let len = -1;
  for (const item of NAV_ITEMS) {
    const path = base + item.href;
    const hit = item.href === "" ? pathname === base : pathname === path || pathname.startsWith(path + "/");
    if (hit && path.length > len) {
      best = item.key;
      len = path.length;
    }
  }
  if (!best && pathname.startsWith("/demo")) {
    const page = pathname.split("/")[2] ?? "";
    best = DEMO_KEYS[page] ?? (page ? null : "overview");
  }
  return best;
}

/** The example app's pages, so its sidebar shows where you are too. */
const DEMO_KEYS: Record<string, string> = {
  pipeline: "leads",
  bookings: "bookings",
  quotes: "quotes",
  quote: "quotes",
  invoices: "invoices",
  invoice: "invoices",
  jobs: "jobs",
  schedule: "schedule",
  customers: "customers",
  customer: "customers",
  expenses: "expenses",
};

const noop = () => () => {};
function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

function Count({ n }: { n?: number }) {
  return n ? (
    <span className="animate-pop min-w-5 rounded-full bg-clay-500 px-1.5 text-center text-xs font-semibold text-white tabular-nums">{n}</span>
  ) : null;
}

/** The sidebar's links. A drop of the rail flows to the page you are on. */
export function SideNav({ orgId, badges = {} }: { orgId: string; badges?: Record<string, number> }) {
  const base = `/o/${orgId}`;
  const active = useActiveKey(base);
  const t = useT();
  const rows = useRef(new Map<string, HTMLAnchorElement>());
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const el = active ? rows.current.get(active) : undefined;
    if (!el) return setPill(null);
    // Measure the row (li), which sits in the list; the link sits in the row.
    const row = el.parentElement ?? el;
    setPill({ top: row.offsetTop, height: el.offsetHeight });
  }, [active]);

  return (
    <nav aria-label={t("Main")}>
      <ul className="relative space-y-1.5">
        <LiquidTab box={pill} />
        {NAV_ITEMS.map((item, i) => {
          const on = item.key === active;
          return (
            <li key={item.key} className="animate-enter relative" style={{ "--i": Math.min(i, 12) * 0.4 } as React.CSSProperties}>
              <Link
                ref={(el) => {
                  if (el) rows.current.set(item.key, el);
                  else rows.current.delete(item.key);
                }}
                href={base + item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "group relative flex min-h-[38px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-300",
                  on ? "font-semibold text-[var(--rail-ink)]" : "gloss-row text-ink-soft hover:text-ink",
                )}
              >
                <Icon
                  name={item.icon}
                  className={cn(
                    "h-[18px] w-[18px] transition-[color,transform] duration-300 group-hover:scale-110",
                    on ? "text-brand-500" : "text-ink-faint group-hover:text-ink-soft",
                  )}
                />
                <span className="flex-1 transition-transform duration-300 group-hover:translate-x-0.5">{t(item.label)}</span>
                <Count n={badges[item.key]} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The white rail down the sidebar's right edge: a new-quote button, quick
 * links, and the open page's name written up the side.
 */
export function SideRail({ orgId }: { orgId: string }) {
  const base = `/o/${orgId}`;
  const active = useActiveKey(base);
  const t = useT();
  const label = NAV_ITEMS.find((i) => i.key === active)?.label;
  const quick: Array<{ href: string; label: string; icon: IconName }> = [
    { href: `${base}/invoices/new`, label: "New invoice", icon: "receipt" },
    { href: `${base}/schedule`, label: "Schedule", icon: "calendar" },
    { href: "/messages", label: "Messages", icon: "message" },
  ];
  return (
    <div className="gloss-rail sticky top-3 my-3 mr-3 flex h-[var(--rail-h)] w-11 shrink-0 flex-col items-center rounded-[22px] py-1.5">
      <Link
        href={`${base}/quotes/new`}
        aria-label={t("New quote")}
        title={t("New quote")}
        className="gloss-cta grid h-8 w-8 place-items-center rounded-xl text-white transition-transform hover:scale-105 active:scale-95"
      >
        <Icon name="plus" className="h-4 w-4" />
      </Link>
      <button
        type="button"
        data-open-search
        data-demo-allow
        aria-label={t("Search")}
        title={t("Search")}
        className="mt-3 grid h-8 w-8 place-items-center rounded-xl opacity-55 transition hover:bg-black/5 hover:opacity-100"
      >
        <Icon name="search" className="h-4 w-4" />
      </button>
      {quick.map((q) => (
        <Link
          key={q.href}
          href={q.href}
          aria-label={t(q.label)}
          title={t(q.label)}
          className="mt-1 grid h-8 w-8 place-items-center rounded-xl opacity-55 transition hover:bg-black/5 hover:opacity-100"
        >
          <Icon name={q.icon} className="h-4 w-4" />
        </Link>
      ))}
      <span className="flex-1" />
      {label ? (
        <span key={label} aria-hidden className="gloss-rail-label mb-3 text-[10px] font-semibold tracking-[0.32em] uppercase opacity-45">
          {t(label)}
        </span>
      ) : null}
    </div>
  );
}

/** Floating glass tab bar on phones, within thumb reach. */
export function BottomNav({ orgId, badges = {} }: { orgId: string; badges?: Record<string, number> }) {
  const base = `/o/${orgId}`;
  const active = useActiveKey(base);
  const t = useT();
  const items = PHONE_KEYS.map((k) => NAV_ITEMS.find((i) => i.key === k)!);
  const at = items.findIndex((i) => i.key === active);
  return (
    <nav
      aria-label={t("Main")}
      className="gloss-side gloss-solid fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 rounded-[24px] md:hidden"
    >
      <ul className="relative grid grid-cols-5 p-1">
        {at >= 0 ? (
          <span
            aria-hidden
            className="absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/5)] rounded-[20px] bg-[var(--rail)] shadow-[0_8px_24px_-10px_rgb(99_102_241/.7)] transition-transform duration-500 ease-[cubic-bezier(.34,1.4,.64,1)]"
            style={{ transform: `translateX(${at * 100}%)` }}
          />
        ) : null}
        {items.map((item) => {
          const on = item.key === active;
          return (
            <li key={item.key} className="relative">
              <Link
                href={base + item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-300 active:scale-95",
                  on ? "font-semibold text-[var(--rail-ink)]" : "text-ink-faint",
                )}
              >
                <span className="relative">
                  <Icon name={item.icon} className={cn("h-5 w-5 transition-transform duration-300", on && "-translate-y-0.5 text-brand-500")} />
                  {badges[item.key] ? (
                    <span className="animate-pop absolute -top-1.5 -right-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-clay-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular-nums">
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

/**
 * The menu button on phones: opens a glass side panel with every page.
 * Closes on a tap outside, Escape, or when a page opens.
 */
export function NavDrawer({ orgId, badges = {}, demo }: { orgId: string; badges?: Record<string, number>; demo?: boolean }) {
  const base = `/o/${orgId}`;
  const active = useActiveKey(base);
  const pathname = usePathname();
  const t = useT();
  const mounted = useMounted();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const rows = useRef(new Map<string, HTMLAnchorElement>());
  const [tab, setTab] = useState<{ top: number; height: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const el = active ? rows.current.get(active) : undefined;
    const row = el?.parentElement;
    setTab(el && row ? { top: row.offsetTop, height: el.offsetHeight } : null);
  }, [active, open]);
  const close = () => setOpenAt(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      removeEventListener("keydown", onKey);
    };
  }, [open]);

  const panel = (
    <div data-app className={cn("fixed inset-0 z-50", !open && "pointer-events-none")} aria-hidden={!open} inert={!open}>
      <div
        className={cn("absolute inset-0 bg-black/55 backdrop-blur-sm transition-opacity duration-300", open ? "opacity-100" : "opacity-0")}
        onClick={close}
        data-demo-allow
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("Menu")}
        className={cn(
          "gloss-side gloss-solid absolute top-2 bottom-2 left-2 w-[min(21rem,88vw)] overflow-y-auto rounded-[28px] [--rail-h:calc(100dvh-2.5rem-2px)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(.22,1,.36,1)]",
          open ? "translate-x-0 opacity-100" : "-translate-x-[110%] opacity-0",
        )}
      >
        <div className="flex min-h-full">
        <div className="min-w-0 flex-1 py-3 pl-3 pr-3">
        <div className="mb-3 flex items-center justify-between px-2 pt-1">
          <Logo />
          <button
            type="button"
            onClick={close}
            data-demo-allow
            aria-label={t("Close")}
            className="grid h-10 w-10 place-items-center rounded-xl text-ink-soft transition hover:bg-ink/5 hover:text-ink active:scale-90"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <ul className="relative space-y-1.5">
          <LiquidTab box={tab} />
          {NAV_ITEMS.map((item, i) => {
            const on = item.key === active;
            return (
              <li
                key={item.key}
                className={cn("transition-[transform,opacity] duration-500 ease-[cubic-bezier(.22,1,.36,1)]", open ? "translate-x-0 opacity-100" : "-translate-x-4 opacity-0")}
                style={{ transitionDelay: open ? `${80 + i * 22}ms` : "0ms" }}
              >
                <Link
                  ref={(el) => {
                    if (el) rows.current.set(item.key, el);
                    else rows.current.delete(item.key);
                  }}
                  href={base + item.href}
                  onClick={() => item.key === active && close()}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors active:scale-[.98]",
                    on ? "font-semibold text-[var(--rail-ink)]" : "gloss-row text-ink-soft hover:text-ink",
                  )}
                >
                  <Icon name={item.icon} className={cn("h-5 w-5", on ? "text-brand-500" : "text-ink-faint")} />
                  <span className="flex-1">{t(item.label)}</span>
                  <Count n={badges[item.key]} />
                </Link>
              </li>
            );
          })}
        </ul>
        <ul className="mt-3 space-y-1.5 border-t border-[var(--gloss-edge)] pt-3">
          {EXTRA.map((item, i) => (
            <li
              key={item.href}
              className={cn("transition-[transform,opacity] duration-500 ease-[cubic-bezier(.22,1,.36,1)]", open ? "translate-x-0 opacity-100" : "-translate-x-4 opacity-0")}
              style={{ transitionDelay: open ? `${80 + (NAV_ITEMS.length + i) * 22}ms` : "0ms" }}
            >
              <Link href={item.href} className="gloss-row flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink-soft transition-colors hover:text-ink">
                <Icon name={item.icon} className="h-5 w-5 text-ink-faint" />
                {t(item.label)}
              </Link>
            </li>
          ))}
        </ul>
        </div>
        <div onClickCapture={close} className="contents">
          <SideRail orgId={orgId} />
        </div>
        </div>
      </aside>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenAt(pathname)}
        aria-label={t("Menu")}
        aria-expanded={open}
        data-demo-allow={demo ? true : undefined}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-soft transition hover:bg-ink/5 hover:text-ink active:scale-90"
      >
        <Icon name="menu" className="h-5 w-5" />
      </button>
      {mounted ? createPortal(panel, document.body) : null}
    </>
  );
}

/**
 * Above each page on computers: where you are (business / page), the date
 * and time, and quick search.
 */
export function TopStrip({ orgId, orgName }: { orgId: string; orgName: string }) {
  const base = `/o/${orgId}`;
  const active = useActiveKey(base);
  const t = useT();
  const label = NAV_ITEMS.find((i) => i.key === active)?.label;
  const [now, setNow] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const lang = strip.current?.closest("[lang]")?.getAttribute("lang") || undefined;
    const tick = () =>
      setNow(
        new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date()),
      );
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div ref={strip} className="mb-6 hidden items-center gap-3 md:flex">
      <nav aria-label={t("Where you are")} className="flex min-w-0 items-center gap-2 text-xs text-ink-faint">
        <Link href={base} className="truncate transition-colors hover:text-ink">
          {orgName}
        </Link>
        {label && active !== "overview" ? (
          <>
            <span aria-hidden>/</span>
            <span key={label} className="animate-enter truncate font-medium text-ink">
              {t(label)}
            </span>
          </>
        ) : null}
      </nav>
      <span className="flex-1" />
      <button
        type="button"
        data-open-search
        data-demo-allow
        className="gloss-row flex h-9 w-60 items-center gap-2 rounded-full px-3 text-xs whitespace-nowrap text-ink-faint transition-colors hover:text-ink lg:w-80"
      >
        <Icon name="search" className="h-3.5 w-3.5" />
        <span className="flex-1 truncate text-left">{t("Search customers, quotes, invoices")}</span>
        <kbd className="rounded border border-[var(--gloss-edge)] px-1.5 font-mono text-[10px]">Ctrl K</kbd>
      </button>
      <span className="gloss-row flex h-9 items-center gap-2 rounded-full px-3 text-xs text-ink-soft tabular-nums" suppressHydrationWarning>
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
        </span>
        <span className="min-w-[9rem] first-letter:uppercase">{now ?? "\u00a0"}</span>
      </span>
    </div>
  );
}
