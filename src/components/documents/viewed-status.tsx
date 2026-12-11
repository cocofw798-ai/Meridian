import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { relativeTime } from "@/lib/format";

/** "Opened 3 times · last 2 h ago" for a sent quote or invoice, on a dark panel. */
export function ViewedStatus({ views, timeZone }: { views: { count: number; last: string | null }; timeZone: string }) {
  if (views.count === 0 || !views.last) {
    return (
      <p className="mb-4 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm text-chrome-soft">
        <Icon name="eye" className="h-4 w-4" /> <T>Not opened yet. You&apos;ll see here when they open it.</T>
      </p>
    );
  }
  return (
    <p className="animate-enter mb-4 flex items-center gap-2 rounded-xl bg-brand-500/15 px-3 py-2 text-sm text-chrome-ink">
      <Icon name="eye" className="h-4 w-4 text-brand-400" />
      <span>
        <span className="font-semibold">Opened {views.count === 1 ? "once" : `${views.count} times`}</span>
        {" · "}last {relativeTime(views.last, timeZone)}
      </span>
    </p>
  );
}
