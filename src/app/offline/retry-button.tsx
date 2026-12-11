"use client";

import { buttonClasses } from "@/components/ui/button";

export function RetryButton() {
  return (
    <div className="mt-6 flex gap-2">
      <button type="button" onClick={() => history.back()} className={buttonClasses("secondary")}>
        Go back
      </button>
      <button type="button" onClick={() => location.reload()} className={buttonClasses("primary")}>
        Try again
      </button>
    </div>
  );
}
