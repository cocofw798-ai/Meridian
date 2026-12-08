import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { signOut } from "@/modules/auth/actions";

export function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Link href="/organizations" aria-label="Meridian home">
          <Logo />
        </Link>
        <div className="ml-auto flex items-center gap-1">
          {children}
          <form action={signOut}>
            <button type="submit" className="min-h-11 rounded-lg px-3 text-sm text-ink-soft hover:bg-muted hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
