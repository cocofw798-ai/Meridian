import type { ReactNode } from "react";
import { tx } from "@/components/i18n/tx";

/**
 * Two-step confirmation for destructive actions without JavaScript dialogs:
 * the first tap reveals the real button.
 */
export function Confirm({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center rounded-xl px-3 text-sm font-medium text-red-700 hover:bg-red-50 [&::-webkit-details-marker]:hidden">
        {tx(label)}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
