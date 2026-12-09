"use client";

import { useEffect } from "react";
import { recordView } from "@/modules/views/actions";

/** Tells the business the customer opened the link. Runs only in a real browser, once per page load. */
export function RecordView({ kind, publicKey }: { kind: "quote" | "invoice"; publicKey: string }) {
  useEffect(() => {
    const done = `viewed:${publicKey}`;
    try {
      if (sessionStorage.getItem(done)) return;
      sessionStorage.setItem(done, "1");
    } catch {
      // Private mode without storage: still record.
    }
    void recordView(kind, publicKey).catch(() => {});
  }, [kind, publicKey]);
  return null;
}
