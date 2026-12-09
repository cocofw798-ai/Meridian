import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { BottomNav, SideNav } from "@/components/org/org-nav";

/** The app's frame (sidebar, phone top bar, tab bar) for the demo and design previews. */
export function DemoShell({ orgId, top = 0, children }: { orgId: string; top?: 0 | 11; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <aside className={`fixed bottom-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-canvas px-3 py-4 md:flex ${top ? "top-11" : "top-0"}`}>
        <div className="mb-5 px-2">
          <Logo />
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink text-sm font-semibold text-white">K</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">Koster Tiling</span>
            <span className="block text-xs text-ink-soft">Owner</span>
          </span>
          <Icon name="chevronsUpDown" className="h-4 w-4 text-ink-faint" />
        </div>
        <div className="mt-5 flex-1">
          <SideNav orgId={orgId} badges={{ leads: 3 }} />
        </div>
      </aside>
      <header className={`sticky z-30 border-b border-line bg-surface/85 backdrop-blur-lg md:hidden ${top ? "top-11" : "top-0"}`}>
        <div className="flex h-14 items-center gap-2 px-3">
          <Logo markOnly />
          <span className="text-sm font-semibold">Koster Tiling</span>
          <Icon name="chevronsUpDown" className="h-4 w-4 text-ink-faint" />
        </div>
      </header>
      <main className="px-4 pt-6 pb-28 md:ml-64 md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
      <BottomNav orgId={orgId} badges={{ leads: 3 }} />
    </div>
  );
}
