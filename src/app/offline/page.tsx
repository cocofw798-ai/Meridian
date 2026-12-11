import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

/** Shown by the service worker when there's no connection and no saved copy. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Logo />
      <span className="mt-10 grid h-14 w-14 place-items-center rounded-2xl bg-muted text-ink-soft">
        <Icon name="cloudOff" className="h-7 w-7" />
      </span>
      <h1 className="mt-5 text-2xl">No connection</h1>
      <p className="mt-2 text-ink-soft">
        This page wasn&apos;t saved on your phone yet. Pages you opened before still work offline: go back and try one of those.
      </p>
      <RetryButton />
    </main>
  );
}
