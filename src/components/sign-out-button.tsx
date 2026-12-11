"use client";

import { Icon } from "@/components/icons";
import { T } from "@/components/i18n/lang-provider";
import { clearOfflinePages } from "@/components/app-runtime";
import { signOut } from "@/modules/auth/actions";

export function SignOutButton({ compact }: { compact?: boolean }) {
  return (
    <form action={signOut} onSubmit={clearOfflinePages}>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-ink-soft hover:bg-muted hover:text-ink"
      >
        <Icon name="logout" className="h-[18px] w-[18px]" />
        <span className={compact ? "sr-only" : undefined}><T>Sign out</T></span>
      </button>
    </form>
  );
}
