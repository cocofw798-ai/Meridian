"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { buttonClasses } from "./button";

export function CopyButton({ value, label = "Copy", copiedLabel = "Copied" }: { value: string; label?: string; copiedLabel?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonClasses("secondary", "sm", "print:hidden")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <><Icon name="check" className="h-4 w-4 animate-pop text-brand-600" /> {copiedLabel}</> : label}
    </button>
  );
}
