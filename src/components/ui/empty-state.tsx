import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";
import { tx } from "@/components/i18n/tx";

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: IconName;
}) {
  return (
    <div className="flex flex-col items-center px-5 py-12 text-center">
      {icon ? (
        <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft">
          <Icon name={icon} className="h-6 w-6" />
        </span>
      ) : null}
      <p className="font-semibold text-ink">{tx(title)}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-ink-soft">{tx(description)}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
