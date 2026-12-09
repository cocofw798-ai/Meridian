import Link from "next/link";
import { Icon } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { relativeTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { FollowUp } from "@/modules/follow-ups/queries";
import { invoiceNumber } from "@/modules/invoices/status";
import { quoteNumber } from "@/modules/quotes/status";

function reason(f: FollowUp, timeZone: string): string {
  if (f.kind === "invoice") {
    const days = Math.max(1, Math.floor((Date.now() - new Date(f.since).getTime()) / 86_400_000));
    return `Overdue ${days === 1 ? "1 day" : `${days} days`}`;
  }
  if (f.viewCount > 0 && f.lastViewedAt) {
    return `Opened ${f.viewCount === 1 ? "once" : `${f.viewCount}×`}, last ${relativeTime(f.lastViewedAt, timeZone)} · no answer yet`;
  }
  return `Sent ${relativeTime(f.since, timeZone)} · not opened yet`;
}

/** Quotes and invoices that need a nudge, each one tap from a ready-made reminder. */
export function FollowUpsCard({ orgId, items, timeZone }: { orgId: string; items: FollowUp[]; timeZone: string }) {
  if (items.length === 0) return null;
  return (
    <Card className="animate-enter mt-4 overflow-hidden border-amber-200" style={stagger(2)}>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping-soft absolute inline-flex h-full w-full rounded-full bg-amber-400" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
            </span>
            Follow up today
          </span>
        }
        description="A quick message often turns these into money. Open one to send a ready-made reminder."
      />
      <ul className="divide-y divide-line/70 border-t border-line/70">
        {items.map((f, i) => {
          const hot = f.kind === "quote" && f.viewCount > 0;
          return (
            <li key={`${f.kind}-${f.id}`} className="animate-enter" style={stagger(i + 3)}>
              <Link
                href={`/o/${orgId}/${f.kind === "quote" ? "quotes" : "invoices"}/${f.id}`}
                className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5"
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                    f.kind === "invoice" ? "bg-red-50 text-red-700" : hot ? "bg-brand-50 text-brand-700" : "bg-amber-50 text-amber-800"
                  }`}
                >
                  <Icon name={f.kind === "invoice" ? "receipt" : hot ? "eye" : "clock"} className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {f.customerName} <span className="font-normal text-ink-faint">· {f.kind === "quote" ? quoteNumber(f.number ?? 0) : invoiceNumber(f.number)}</span>
                  </span>
                  <span className={`block truncate text-sm ${f.kind === "invoice" ? "text-red-700" : "text-ink-soft"}`}>{reason(f, timeZone)}</span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold tabular-nums">{formatMoney(f.totalMinor, f.currencyCode, { compact: true })}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">Remind <Icon name="arrowRight" className="h-3 w-3" /></span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
