"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";

type Box = { top: number; height: number };

/**
 * The open page's tab as a drop of liquid that flows out of the sidebar's
 * rail. A "goo" filter melts the tab into the rail, so the joins curve like
 * water. When the page changes, its top and bottom edges are two springs:
 * the leading edge races ahead and the trailing one catches up, so the drop
 * stretches thin as it travels, then lands with a wobble.
 *
 * Sits inside the (relative) list, behind the links. `reach` is how far past
 * the list's right edge the rail ends; `rail` is the rail's width.
 */
export function LiquidTab({ box, reach = 56, rail = 44 }: { box: Box | null; reach?: number; rail?: number }) {
  const id = "liquid" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const blob = useRef<HTMLSpanElement>(null);
  const state = useRef<{ y1: number; y2: number; v1: number; v2: number; x: number; vx: number } | null>(null);
  const target = useRef<Box | null>(null);
  const frame = useRef(0);
  const PAD = 48;

  const paint = () => {
    const s = state.current;
    const el = blob.current;
    if (!s || !el || !target.current) return;
    const h = Math.max(8, s.y2 - s.y1);
    // Keep the volume: a stretched drop gets thinner.
    const stretch = Math.max(0, h / target.current.height - 1);
    const squeeze = Math.min(110, stretch * 34);
    el.style.transform = `translateY(${s.y1 + PAD}px)`;
    el.style.height = `${h}px`;
    el.style.left = `${squeeze + s.x}px`;
    el.style.borderRadius = `${Math.min(h / 2, 14 + stretch * 10)}px 0 0 ${Math.min(h / 2, 14 + stretch * 10)}px`;
  };

  useLayoutEffect(() => {
    if (!box) return;
    target.current = box;
    const s = state.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!s || still) {
      state.current = { y1: box.top, y2: box.top + box.height, v1: 0, v2: 0, x: 0, vx: 0 };
      paint();
      return;
    }
    // A small push sideways too, so the drop sloshes as it lands.
    s.vx += Math.sign(box.top - s.y1) * 60;
    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const t = target.current!;
      const down = t.top > s.y1;
      // The edge that leads is stiff; the one that trails is soft and bouncy.
      const lead = { k: 420, c: 24 };
      const trail = { k: 150, c: 13 };
      const top = down ? trail : lead;
      const bottom = down ? lead : trail;
      s.v1 += (top.k * (t.top - s.y1) - top.c * s.v1) * dt;
      s.v2 += (bottom.k * (t.top + t.height - s.y2) - bottom.c * s.v2) * dt;
      s.vx += (-260 * s.x - 14 * s.vx) * dt;
      s.y1 += s.v1 * dt;
      s.y2 += s.v2 * dt;
      s.x += s.vx * dt;
      paint();
      const resting =
        Math.abs(t.top - s.y1) < 0.3 &&
        Math.abs(t.top + t.height - s.y2) < 0.3 &&
        Math.abs(s.v1) + Math.abs(s.v2) + Math.abs(s.vx) < 4 &&
        Math.abs(s.x) < 0.3;
      if (resting) {
        Object.assign(s, { y1: t.top, y2: t.top + t.height, v1: 0, v2: 0, x: 0, vx: 0 });
        paint();
      } else frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    // paint reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box?.top, box?.height]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  if (!box) return null;
  return (
    <div
      aria-hidden
      className="liquid-tab pointer-events-none absolute left-0"
      style={{ top: -PAD, bottom: -PAD, right: -reach, filter: `url(#${id}) drop-shadow(0 8px 14px rgb(99 102 241 / 0.4))` }}
    >
      <svg className="absolute h-0 w-0" aria-hidden focusable="false">
        <filter id={id} colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>
      <span className="absolute top-0 right-0 bottom-0 bg-[var(--rail)]" style={{ width: rail }} />
      <span ref={blob} className="absolute top-0 right-0 rounded-l-[14px] bg-[var(--rail)] will-change-transform" />
    </div>
  );
}
