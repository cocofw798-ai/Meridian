"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";

/** A single example quote or invoice in the demo opens the public example page. */
export function exampleFor(href: string | null): string | null {
  const path = href?.split(/[?#]/)[0] ?? "";
  if (/^\/o\/[^/]+\/quotes\/[^/]+$/.test(path)) return "/demo/quote";
  if (/^\/o\/[^/]+\/invoices\/[^/]+$/.test(path)) return "/demo/invoice";
  if (/^\/o\/[^/]+\/quotes$/.test(path)) return "/demo/quotes";
  if (/^\/o\/[^/]+\/invoices$/.test(path)) return "/demo/invoices";
  if (/^\/o\/[^/]+\/customers$/.test(path)) return "/demo/customers";
  const customer = /^\/o\/[^/]+\/customers\/(c-[a-z-]+)$/.exec(path);
  if (customer) return `/demo/customer?c=${customer[1]}`;
  if (/^\/o\/[^/]+\/jobs$/.test(path)) return "/demo/jobs";
  if (/^\/o\/[^/]+\/leads$/.test(path)) return "/demo/pipeline";
  if (/^\/o\/[^/]+\/schedule$/.test(path)) return "/demo/schedule";
  if (/^\/o\/[^/]+\/bookings$/.test(path)) return "/demo/bookings";
  if (/^\/o\/[^/]+\/expenses$/.test(path)) return "/demo/expenses";
  if (/^\/o\/[^/]+$/.test(path)) return "/demo";
  return null;
}

/**
 * Wraps the public demo. Taps on anything that would change or open real
 * data are stopped and explained instead, so nothing pretends to work.
 * Elements marked `data-demo-allow` (and their contents) still work, and a
 * tap on one quote or invoice opens the matching example page.
 */
export function DemoGuard({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const explain = () => {
    setShown((n) => n + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(0), 4000);
  };

  useEffect(() => {
    // Forms can also be sent with Enter. Stop every submit natively, before
    // it reaches React's form actions, so nothing is ever sent from the demo.
    const el = root.current;
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      explain();
    };
    el?.addEventListener("submit", stop, true);
    return () => {
      el?.removeEventListener("submit", stop, true);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div
      ref={root}
      onClickCapture={(e) => {
        const el = (e.target as HTMLElement).closest(
          "a, button, summary, input, select, textarea, label",
        );
        if (!el || el.closest("[data-demo-allow]")) return;
        e.preventDefault();
        e.stopPropagation();
        const example = el instanceof HTMLAnchorElement ? exampleFor(el.getAttribute("href")) : null;
        if (example) router.push(example);
        else explain();
      }}
    >
      {children}
      {shown ? (
        <div
          key={shown}
          role="status"
          data-demo-allow
          className="animate-enter-scale fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-raised md:bottom-6"
        >
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">This is a demo.</span>{" "}
            <span className="text-ink-soft">
              Make a free account to do it for real.
            </span>
          </p>
          <Link
            href="/register"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
          >
            Start free <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/** Thin strip on top of every demo page. */
export function DemoBar({ current }: { current: "app" | "quote" | "invoice" }) {
  return (
    <div
      data-demo-allow
      className="sticky top-0 z-40 bg-primary text-primary-ink print:hidden"
    >
      <div className="mx-auto flex h-11 max-w-6xl items-center gap-3 px-3 text-sm">
        <span className="rounded-md bg-primary-ink/10 px-2 py-0.5 text-xs font-semibold tracking-wider uppercase">
          Demo
        </span>
        <span className="hidden truncate sm:inline">
          Example data. Tap around, nothing is saved.
        </span>
        <span className="ml-auto flex items-center gap-1">
          {current === "app" ? (
            <span className="hidden items-center gap-1 lg:flex">
              <Link href="/demo" className="rounded-lg px-2.5 py-1.5 font-medium hover:bg-primary-ink/10">Home</Link>
              <Link href="/demo/pipeline" className="rounded-lg px-2.5 py-1.5 font-medium hover:bg-primary-ink/10">Board</Link>
              <Link href="/demo/schedule" className="rounded-lg px-2.5 py-1.5 font-medium hover:bg-primary-ink/10">Schedule</Link>
              <button type="button" data-open-search className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium hover:bg-primary-ink/10">
                <Icon name="search" className="h-3.5 w-3.5" /> Search <kbd className="rounded border border-primary-ink/25 px-1 font-mono text-[10px]">Ctrl K</kbd>
              </button>
              <span aria-hidden className="mx-1 h-4 w-px bg-primary-ink/20" />
            </span>
          ) : (
            <Link
              href={current === "quote" ? "/demo/invoice" : "/demo/quote"}
              className="hidden rounded-lg px-2.5 py-1.5 font-medium hover:bg-primary-ink/10 min-[400px]:inline-block"
            >
              {current === "quote" ? "Invoice" : "Quote"}
            </Link>
          )}
          <Link
            href={current === "app" ? "/demo/quote" : "/demo"}
            className="rounded-lg px-2.5 py-1.5 font-medium hover:bg-primary-ink/10"
          >
            {current === "app" ? "Customer's view" : "Your view"}
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1 rounded-lg bg-primary-ink px-3 py-1.5 font-semibold text-primary"
          >
            Start free <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
        </span>
      </div>
    </div>
  );
}
