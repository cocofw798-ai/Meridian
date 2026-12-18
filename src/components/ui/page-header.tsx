import type { ReactNode } from "react";
import { tx } from "@/components/i18n/tx";

export function PageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
      <div className="min-w-0">
        <h1 className="text-[30px] leading-tight text-ink sm:text-[38px]">{tx(title)}</h1>
        {description ? <p className="mt-1 text-sm text-ink-soft">{tx(description)}</p> : null}
      </div>
      {action}
    </header>
  );
}
