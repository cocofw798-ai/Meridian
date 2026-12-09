"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** "/" or Ctrl/⌘+K jumps to search from anywhere in the app. */
export function SearchShortcut({ orgId }: { orgId: string }) {
  const router = useRouter();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = !!target?.closest("input, textarea, select, [contenteditable=true]");
      const combo = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (!combo && (e.key !== "/" || typing || e.metaKey || e.ctrlKey || e.altKey)) return;
      e.preventDefault();
      const field = document.getElementById("sidebar-search") as HTMLInputElement | null;
      if (field && field.offsetParent !== null) field.focus();
      else router.push(`/o/${orgId}/search`);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [orgId, router]);
  return null;
}
