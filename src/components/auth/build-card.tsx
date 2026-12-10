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
      className="build-card beam assemble relative rounded-3xl border border-line bg-surface p-6 shadow-soft-lg sm:p-8"
    >
      {children}
    </div>
  );
}
