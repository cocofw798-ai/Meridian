"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Numbers that follow their targets like weights on springs: they speed up,
 * slow down and settle, instead of jumping. Starts at the targets (so the
 * server and the first paint agree); with reduced motion it just jumps.
 */
export function useSprings(targets: number[], { stiffness = 170, damping = 24 } = {}): number[] {
  const [values, setValues] = useState(targets);
  const pos = useRef(targets.slice());
  const vel = useRef(targets.map(() => 0));
  const goal = useRef(targets);
  const frame = useRef(0);
  const key = targets.join(",");

  useEffect(() => {
    goal.current = key.split(",").map(Number);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pos.current = goal.current.slice();
      setValues(goal.current.slice());
      return;
    }
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      let moving = false;
      const g = goal.current;
      for (let i = 0; i < g.length; i++) {
        const x = pos.current[i] ?? g[i];
        const v = vel.current[i] ?? 0;
        const a = -stiffness * (x - g[i]) - damping * v;
        const nv = v + a * dt;
        const nx = x + nv * dt;
        const scale = Math.max(1, Math.abs(g[i]));
        if (Math.abs(nx - g[i]) / scale < 1e-4 && Math.abs(nv) / scale < 1e-3) {
          pos.current[i] = g[i];
          vel.current[i] = 0;
        } else {
          pos.current[i] = nx;
          vel.current[i] = nv;
          moving = true;
        }
      }
      setValues(pos.current.slice());
      if (moving) frame.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [key, stiffness, damping]);

  return values;
}
