import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { signOut } from "@/modules/auth/actions";

export function SignOutButton({ compact }: { compact?: boolean }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-ink-soft hover:bg-muted hover:text-ink"
      >
        <Icon name="logout" className="h-[18px] w-[18px]" />
        <span className={compact ? "sr-only" : undefined}>Sign out</span>
      </button>
    </form>
  );
}

/** App bar for pages outside an organization. */
export function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/85 text-ink backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
        <Link href="/organizations" aria-label="Meridian home" className="shrink-0">
          <Logo />
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {children}
          <SignOutButton compact />
        </div>
      </div>
    </header>
  );
}
