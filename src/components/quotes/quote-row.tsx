import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { relativeTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { QuoteListItem } from "@/modules/quotes/queries";
import { QUOTE_STATUS_META, quoteNumber } from "@/modules/quotes/status";

const ACCENT: Record<QuoteListItem["status"], string> = {
  draft: "bg-line",
  sent: "bg-amber-400",
  accepted: "bg-brand-500",
  declined: "bg-red-300",
};

export function QuoteRow({ orgId, quote, index, timeZone }: { orgId: string; quote: QuoteListItem; index: number; timeZone: string }) {
  const meta = QUOTE_STATUS_META[quote.status];
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link
        href={`/o/${orgId}/quotes/${quote.id}`}
        className="relative flex items-center gap-3 py-3.5 pr-4 pl-5 transition-colors hover:bg-muted/60 sm:pr-5"
      >
        <span aria-hidden className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${ACCENT[quote.status]}`} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="truncate font-medium">{quote.title}</span>
          </p>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            <span className="font-mono text-xs text-ink-faint">{quoteNumber(quote.number)}</span> · {quote.customerName} ·{" "}
            {relativeTime(quote.createdAt, timeZone)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="font-semibold tabular-nums">{formatMoney(quote.totalMinor, quote.currencyCode)}</span>
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
        </div>
      </Link>
    </li>
  );
}
