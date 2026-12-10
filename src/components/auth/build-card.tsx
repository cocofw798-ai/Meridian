"use client";

import { useState, type ReactNode } from "react";

/**
 * The sign-in card. It plays its build animation once; when that ends it is
 * marked built, so the next screen's fields slot in without waiting.
 */
export function BuildCard({ children }: { children: ReactNode }) {
  const [built, setBuilt] = useState(false);
  return (
    <div
      data-built={built ? "" : undefined}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && e.animationName === "build-clock") setBuilt(true);
      }}
      className="build-card assemble relative rounded-3xl border-2 border-ink bg-surface p-6 sm:p-8"
    >
      {children}
    </div>
  );
}
