import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { QuoteListItem } from "@/modules/quotes/queries";
import { QUOTE_STATUS_META, quoteNumber } from "@/modules/quotes/status";

/** Days from today until a YYYY-MM-DD date (negative once it has passed). */
function daysUntil(day: string): number {
  return Math.round((Date.parse(`${day}T12:00:00Z`) - Date.now()) / 86_400_000);
}

function shortDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** For a sent quote: how often it was opened, and how long the price holds. */
function SentLine({ quote }: { quote: QuoteListItem }) {
  const n = quote.viewCount;
  const left = quote.validUntil ? daysUntil(quote.validUntil) : null;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className={cn("inline-flex items-center gap-1.5", n > 0 ? "text-brand-700" : "text-ink-faint")}>
        <span aria-hidden className="flex items-center gap-0.5">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i < n ? "bg-brand-500" : "bg-line")} />
          ))}
        </span>
        {n > 0 ? <T vars={{ n }}>{"Opened {n}×"}</T> : <T>Not opened yet</T>}
      </span>
      {quote.validUntil && left !== null ? (
        <span className={cn("inline-flex items-center gap-1.5", left < 0 ? "text-brick-700" : left <= 3 ? "text-saffron-700" : "text-ink-faint")}>
          <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", left < 0 ? "bg-brick-500" : left <= 3 ? "bg-saffron-500" : "bg-line")} />
          <T vars={{ date: shortDay(quote.validUntil) }}>{left < 0 ? "Expired {date}" : "Expires {date}"}</T>
        </span>
      ) : null}
    </span>
  );
}

export function QuoteRow({ orgId, quote, index, timeZone }: { orgId: string; quote: QuoteListItem; index: number; timeZone: string }) {
  const meta = QUOTE_STATUS_META[quote.status];
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link
        href={`/o/${orgId}/quotes/${quote.id}`}
        className="group relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5"
      >
        <Avatar name={quote.customerName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{quote.title}</p>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            <span className="font-mono text-xs text-ink-faint">{quoteNumber(quote.number)}</span> · {quote.customerName} ·{" "}
            {relativeTime(quote.createdAt, timeZone)}
          </p>
          {quote.status === "sent" ? <SentLine quote={quote} /> : null}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={cn("font-semibold tabular-nums", quote.status === "declined" && "text-ink-faint")}>
            {formatMoney(quote.totalMinor, quote.currencyCode)}
          </span>
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
        </div>
        <Icon
          name="chevronRight"
          className="hidden h-4 w-4 shrink-0 -translate-x-1 text-ink-faint opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 sm:block"
        />
      </Link>
    </li>
  );
}
