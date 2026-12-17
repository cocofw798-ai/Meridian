"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/i18n/lang-provider";
import { Icon, type IconName } from "@/components/icons";
import { exampleFor } from "@/components/demo/demo-guard";
import { NAV_ITEMS } from "@/components/org/org-nav";
import { DEMO_SEARCH } from "@/lib/demo/search-data";
import { badge, SEARCH_GROUPS } from "@/components/search/search-results";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { invoiceNumber } from "@/modules/invoices/status";
import { quoteNumber } from "@/modules/quotes/status";
import { quickSearch } from "@/modules/search/actions";
import type { SearchResult } from "@/modules/search/types";

type Item = {
  key: string;
  group: string;
  label: string;
  sub?: string | null;
  icon: IconName;
  href: string;
  money?: string | null;
  badge?: { label: string; tone: BadgeTone } | null;
  /** Remembered under "Recent" when opened. */
  remember?: boolean;
};

const CREATE: Array<{ label: string; href: string; icon: IconName }> = [
  { label: "New quote", href: "/quotes/new", icon: "quote" },
  { label: "Add lead", href: "/leads/new", icon: "leads" },
  { label: "New invoice", href: "/invoices/new", icon: "receipt" },
  { label: "New job", href: "/jobs/new", icon: "briefcase" },
  { label: "Add customer", href: "/customers/new", icon: "customers" },
  { label: "Add expense", href: "/expenses/new", icon: "card" },
];

const OPEN_EVENT = "meridian:search";

/** Opens the quick search from anywhere: <button onClick={openSearch}>. */
export function openSearch() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function toItem(orgId: string, r: SearchResult): Item {
  const g = SEARCH_GROUPS.find((x) => x.kind === r.kind)!;
  const num = r.kind === "quote" && r.number ? quoteNumber(r.number) : r.kind === "invoice" ? invoiceNumber(r.number) : null;
  return {
    key: `${r.kind}-${r.id}`,
    group: g.label,
    label: r.title,
    sub: [num, r.subtitle].filter(Boolean).join(" · ") || null,
    icon: g.icon,
    href: `/o/${orgId}/${g.path}/${r.id}`,
    money: r.totalMinor !== null && r.currencyCode ? formatMoney(r.totalMinor, r.currencyCode, { compact: true }) : null,
    badge: badge(r),
    remember: true,
  };
}

/**
 * Quick search (Ctrl/⌘+K or "/"): jump to any page, create something, or find
 * a customer, inquiry, quote or invoice as you type. Anything marked
 * `data-open-search` opens it too.
 */
export function CommandPalette({ orgId, canWrite, demo }: { orgId: string; canWrite: boolean; /** Example data, demo pages only. */ demo?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [results, setResults] = useState<Item[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "off">("idle");
  const [recent, setRecent] = useState<Item[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<number, HTMLElement>());
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);
  const seq = useRef(0);
  const storeKey = `meridian:recent:${orgId}`;

  const show = useCallback(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(storeKey) ?? "[]") as Item[]);
    } catch {
      setRecent([]);
    }
    setQuery("");
    setResults([]);
    setActive(0);
    setOpen(true);
  }, [storeKey]);

  // Keyboard shortcuts and [data-open-search] triggers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target?.closest("input, textarea, select, [contenteditable=true]");
      const combo = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (!combo && (e.key !== "/" || typing || e.metaKey || e.ctrlKey || e.altKey)) return;
      e.preventDefault();
      show();
    };
    const onTrigger = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-open-search]");
      if (!el) return;
      e.preventDefault();
      (el as HTMLElement).blur();
      show();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    document.addEventListener("click", onTrigger, true);
    document.addEventListener("focusin", onTrigger, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
      document.removeEventListener("click", onTrigger, true);
      document.removeEventListener("focusin", onTrigger, true);
    };
  }, [show]);

  // While open: focus the field, keep the page still.
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Live results, a moment after typing stops.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      setState("loading");
      try {
        const found = demo
          ? { available: true, results: DEMO_SEARCH.filter((r) => `${r.title} ${r.subtitle ?? ""} ${r.number ?? ""}`.toLowerCase().includes(q.toLowerCase())) }
          : await quickSearch(orgId, q);
        if (id !== seq.current) return;
        setResults(found.results.map((r) => toItem(orgId, r)));
        setState(found.available ? "idle" : "off");
      } catch {
        if (id === seq.current) setState("idle");
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, orgId, demo]);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const base = `/o/${orgId}`;
    const create: Item[] = canWrite
      ? CREATE.map((c) => ({ key: `new-${c.href}`, group: "Create", label: t(c.label), icon: c.icon, href: base + c.href }))
      : [];
    const pages: Item[] = NAV_ITEMS.map((n) => ({ key: `go-${n.key}`, group: "Go to", label: t(n.label), icon: n.icon, href: base + n.href }));
    const all = !q
      ? [...recent.map((r) => ({ ...r, group: "Recent", key: `recent-${r.key}` })), ...create, ...pages]
      : [...(q.length >= 2 ? results : []), ...[...create, ...pages].filter((i) => i.label.toLowerCase().includes(q))];
    // The demo only goes where an example page exists.
    return demo ? all.flatMap((i) => (exampleFor(i.href) ? [{ ...i, href: exampleFor(i.href)! }] : [])) : all;
  }, [query, results, recent, canWrite, orgId, t, demo]);

  const current = Math.min(active, Math.max(0, items.length - 1));

  // The highlight glides to the active row.
  useLayoutEffect(() => {
    const el = rows.current.get(current);
    if (!open || !el) return setPill(null);
    setPill({ top: el.offsetTop, height: el.offsetHeight });
    el.scrollIntoView({ block: "nearest" });
  }, [current, open, items]);

  const go = (item: Item) => {
    if (item.remember && !demo) {
      const next = [item, ...recent.filter((r) => r.key !== item.key)].slice(0, 5);
      try {
        localStorage.setItem(storeKey, JSON.stringify(next));
      } catch {}
    }
    setOpen(false);
    router.push(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (items.length ? (Math.min(a, items.length - 1) + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (items.length ? (Math.min(a, items.length - 1) - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter" && items[current]) {
      e.preventDefault();
      go(items[current]);
    }
  };

  if (!open) return null;

  const q = query.trim();
  let lastGroup = "";

  return createPortal(
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={t("Search")} onKeyDown={onKeyDown}>
      <button type="button" aria-label={t("Close")} className="palette-backdrop absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
      <div className="palette-panel relative mx-3 mt-3 flex max-h-[min(640px,85dvh)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-raised sm:mx-auto sm:mt-[12vh] sm:max-w-xl">
        <div className="relative flex items-center border-b border-line">
          <Icon name="search" className="pointer-events-none absolute left-4 h-5 w-5 text-ink-faint" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              if (e.target.value.trim().length < 2) setResults([]);
            }}
            type="text"
            inputMode="search"
            enterKeyHint="go"
            autoComplete="off"
            maxLength={100}
            placeholder={t("Search or jump to…")}
            aria-label={t("Search customers, inquiries, quotes and invoices")}
            aria-controls="palette-list"
            className="block min-h-14 w-full bg-transparent pr-16 pl-12 text-base text-ink placeholder:text-ink-faint focus:outline-none"
          />
          {state === "loading" ? <span className="absolute right-14 h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden /> : null}
          <kbd className="absolute right-4 rounded border border-line px-1.5 font-mono text-[11px] text-ink-faint">Esc</kbd>
        </div>

        <div ref={list} id="palette-list" role="listbox" className="relative flex-1 overflow-y-auto overscroll-contain p-2">
          {pill ? (
            <span
              aria-hidden
              className="pointer-events-none absolute right-2 left-2 rounded-xl bg-brand-50 ring-1 ring-brand-200 transition-[transform,height] duration-200 ease-[cubic-bezier(.3,1.35,.5,1)]"
              style={{ transform: `translateY(${pill.top}px)`, height: pill.height, top: 0 }}
            />
          ) : null}
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-ink-soft">
              {state === "off"
                ? t("Search is being switched on. Please try again in a little while.")
                : q.length < 2
                  ? t("Type at least two letters.")
                  : state === "loading"
                    ? t("Searching…")
                    : t("Nothing found for “{q}”", { q })}
            </p>
          ) : (
            items.map((item, i) => {
              const head = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              return (
                <div key={item.key}>
                  {head ? <p className="px-3 pt-3 pb-1 text-[11px] font-medium tracking-[0.12em] text-ink-faint uppercase">{t(head)}</p> : null}
                  <a
                    ref={(el) => {
                      if (el) rows.current.set(i, el);
                      else rows.current.delete(i);
                    }}
                    href={item.href}
                    role="option"
                    aria-selected={i === current}
                    onMouseMove={() => i !== current && setActive(i)}
                    onClick={(e) => {
                      e.preventDefault();
                      go(item);
                    }}
                    className="relative flex min-h-12 items-center gap-3 rounded-xl px-3 py-2"
                  >
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors", i === current ? "bg-brand-500 text-white" : "bg-muted text-ink-soft")}>
                      <Icon name={item.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.label}</span>
                      {item.sub ? <span className="block truncate text-xs text-ink-soft">{item.sub}</span> : null}
                    </span>
                    {item.money ? <span className="shrink-0 text-sm font-semibold tabular-nums">{item.money}</span> : null}
                    {item.badge ? <Badge tone={item.badge.tone}>{t(item.badge.label)}</Badge> : null}
                    {i === current ? <Icon name="arrowRight" className="h-4 w-4 shrink-0 text-brand-700" /> : null}
                  </a>
                </div>
              );
            })
          )}
        </div>

        <p className="hidden items-center gap-3 border-t border-line px-4 py-2 text-[11px] text-ink-faint sm:flex">
          <span><kbd className="font-mono">↑↓</kbd> {t("to move")}</span>
          <span><kbd className="font-mono">Enter</kbd> {t("to open")}</span>
          <span className="ml-auto"><kbd className="font-mono">Ctrl K</kbd> {t("from anywhere")}</span>
        </p>
      </div>
    </div>,
    document.body,
  );
}
