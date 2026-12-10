import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AppNav, AppNavView, UnreadBubble } from "@/components/community/app-nav";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { signOut } from "@/modules/auth/actions";
import { countUnreadThreads } from "@/modules/community/queries";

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

export async function UnreadCount() {
  return <UnreadBubble count={await countUnreadThreads()} />;
}

/** App bar for pages outside an organization. */
export function TopBar({ children, nav = true }: { children?: ReactNode; nav?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/85 text-ink backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-4">
        <Link href="/organizations" aria-label="Meridian home" className="shrink-0">
          <span className="sm:hidden">
            <Logo markOnly />
          </span>
          <span className="hidden sm:inline">
            <Logo />
          </span>
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-0.5">
          {nav ? (
            <Suspense fallback={<AppNavView pathname="" />}>
              <AppNav
                messagesBadge={
                  <Suspense>
                    <UnreadCount />
                  </Suspense>
                }
              />
            </Suspense>
          ) : null}
          {children}
          <SignOutButton compact />
        </div>
      </div>
    </header>
  );
}
