import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { CommandPalette } from "@/components/org/command-palette";
import { BottomNav, NavDrawer, SideNav } from "@/components/org/org-nav";

/** The app's frame (sidebar, phone top bar, tab bar) for the demo and design previews. */
export function DemoShell({ orgId, top = 0, children }: { orgId: string; top?: 0 | 11; children: ReactNode }) {
  return (
    <div data-app className="min-h-dvh">
      <div aria-hidden className="app-backdrop" />
      <CommandPalette orgId={orgId} canWrite={false} demo />
      <aside className={`glass fixed bottom-3 left-3 z-30 hidden w-64 flex-col overflow-y-auto rounded-3xl px-3 py-4 md:flex ${top ? "top-14" : "top-3"}`}>
        <div className="mb-5 px-2">
          <Logo />
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink text-sm font-semibold text-surface">K</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">Koster Tiling</span>
            <span className="block text-xs text-ink-soft">Owner</span>
          </span>
          <Icon name="chevronsUpDown" className="h-4 w-4 text-ink-faint" />
        </div>
        <div className="relative mt-3">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            readOnly
            data-open-search
            data-demo-allow
            placeholder="Search"
            aria-label="Search"
            className="block min-h-10 w-full rounded-xl border border-line bg-surface pr-9 pl-9 text-sm placeholder:text-ink-faint"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[11px] text-ink-faint">/</kbd>
        </div>
        <div className="mt-4 flex-1">
          <SideNav orgId={orgId} badges={{ leads: 3 }} />
        </div>
      </aside>
      <header className={`sticky z-30 border-b border-line/60 bg-canvas/70 backdrop-blur-xl md:hidden ${top ? "top-11" : "top-0"}`}>
        <div className="flex h-14 items-center gap-2 px-2">
          <NavDrawer orgId={orgId} badges={{ leads: 3 }} demo />
          <span className="text-sm font-semibold">Koster Tiling</span>
          <Icon name="chevronsUpDown" className="h-4 w-4 text-ink-faint" />
          <span className="ml-auto flex items-center">
            <button type="button" data-open-search data-demo-allow aria-label="Search" className="grid h-11 w-11 place-items-center rounded-xl text-ink-soft">
              <Icon name="search" className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-xl text-ink-soft">
              <Icon name="settings" className="h-5 w-5" />
            </button>
          </span>
        </div>
      </header>
      <main className="animate-page px-4 pt-6 pb-32 md:ml-[17rem] md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
      <BottomNav orgId={orgId} badges={{ leads: 3 }} />
    </div>
  );
}
