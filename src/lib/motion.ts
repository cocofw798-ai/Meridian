import type { CSSProperties } from "react";

/** Stagger index for .animate-* classes: style={stagger(2)}. */
export function stagger(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}
