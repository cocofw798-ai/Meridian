"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useSprings } from "@/lib/use-springs";

/**
 * Leans gently toward the pointer on springs, with a soft light where the
 * pointer is. Touch screens just get the press.
 */
export function Tilt({ children, className, max = 4 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState({ rx: 0, ry: 0, px: 50, py: 50, on: 0 });
  const [rx, ry, px, py, on] = useSprings([target.rx, target.ry, target.px, target.py, target.on], { stiffness: 220, damping: 20 });

  return (
    <div
      ref={ref}
      className={cn("relative [perspective:800px]", className)}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const fx = (e.clientX - r.left) / r.width;
        const fy = (e.clientY - r.top) / r.height;
        setTarget({ rx: (0.5 - fy) * max * 2, ry: (fx - 0.5) * max * 2, px: fx * 100, py: fy * 100, on: 1 });
      }}
      onPointerLeave={() => setTarget((t) => ({ ...t, rx: 0, ry: 0, on: 0 }))}
    >
      <div
        className="relative h-full transition-[scale] duration-150 active:scale-[.98]"
        style={{ transform: rx || ry ? `rotateX(${rx}deg) rotateY(${ry}deg)` : undefined }}
      >
        {children}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{ opacity: on, background: `radial-gradient(240px circle at ${px}% ${py}%, rgb(16 185 129 / 0.10), transparent 60%)`, borderRadius: "1rem" }}
        />
      </div>
    </div>
  );
}
