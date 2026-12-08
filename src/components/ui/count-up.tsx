"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/money";

/**
 * A number that counts up when it first appears. Renders the final value on
 * the server (so it is correct without JavaScript), then animates on mount.
 */
export function CountUp({ value, currency, compact, className }: { value: number; currency?: string; compact?: boolean; className?: string }) {
  const [shown, setShown] = useState(value);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || value === 0) return;
    started.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duration = 1100;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      setShown(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const text = currency ? formatMoney(shown, currency, { compact }) : new Intl.NumberFormat("en").format(shown);
  return <span className={className} aria-label={currency ? formatMoney(value, currency) : String(value)}>{text}</span>;
}
