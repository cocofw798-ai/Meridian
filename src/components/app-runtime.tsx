"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";

function subscribeOnline(cb: () => void) {
  addEventListener("online", cb);
  addEventListener("offline", cb);
  return () => {
    removeEventListener("online", cb);
    removeEventListener("offline", cb);
  };
}

/** Registers the service worker once (in production). */
export function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => null);
}

/**
 * Inside the app: keeps the open page readable offline and says so when the
 * connection drops.
 */
export function AppRuntime() {
  const pathname = usePathname();
  const search = useSearchParams();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  useEffect(() => {
    if (!online || !("serviceWorker" in navigator)) return;
    const qs = search.toString();
    navigator.serviceWorker.controller?.postMessage({ type: "keep", url: pathname + (qs ? `?${qs}` : "") });
  }, [pathname, search, online]);

  if (online) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-saffron-500 px-4 py-1.5 text-center text-sm font-medium text-zinc-950 print:hidden">
      <Icon name="cloudOff" className="h-4 w-4 shrink-0" />
      Offline. You see the pages you opened before; changes need a connection.
    </div>
  );
}

/** Clears the pages kept on this device, before signing out. */
export function clearOfflinePages() {
  navigator.serviceWorker?.controller?.postMessage("clear-pages");
}
