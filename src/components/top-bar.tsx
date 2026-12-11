import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AppNav, AppNavView, UnreadBubble } from "@/components/community/app-nav";
import { Logo } from "@/components/logo";
import { AppRuntime } from "@/components/app-runtime";
import { SignOutButton } from "@/components/sign-out-button";
import { countUnreadThreads } from "@/modules/community/queries";

export { SignOutButton };

export async function UnreadCount() {
  return <UnreadBubble count={await countUnreadThreads()} />;
}

/** App bar for pages outside an organization. */
export function TopBar({ children, nav = true }: { children?: ReactNode; nav?: boolean }) {
  return (
    <header data-app className="sticky top-0 z-30 border-b border-line bg-surface/85 text-ink backdrop-blur-lg">
      <Suspense fallback={null}>
        <AppRuntime />
      </Suspense>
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
