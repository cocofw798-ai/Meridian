import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { QuoteListItem } from "@/modules/quotes/queries";
import { QUOTE_STATUS_META, quoteNumber } from "@/modules/quotes/status";

/** Quotes belonging to a lead or customer, with a shortcut to create one. */
export function LinkedQuotes({ orgId, quotes, newHref, canWrite }: { orgId: string; quotes: QuoteListItem[]; newHref: string; canWrite: boolean }) {
  return (
    <Card>
      <CardHeader title="Quotes" />
      {quotes.length > 0 ? (
        <ul className="divide-y divide-line/70">
          {quotes.map((q) => (
            <li key={q.id}>
              <Link href={`/o/${orgId}/quotes/${q.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{q.title}</span>
                  <span className="font-mono text-xs text-ink-faint">{quoteNumber(q.number)}</span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="text-sm font-semibold tabular-nums">{formatMoney(q.totalMinor, q.currencyCode)}</span>
                  <Badge tone={QUOTE_STATUS_META[q.status].tone}>{QUOTE_STATUS_META[q.status].label}</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {canWrite ? (
        <CardBody className={quotes.length ? "border-t border-line/70" : undefined}>
          <Link href={newHref} className={buttonClasses(quotes.length ? "secondary" : "primary", "md", "w-full")}>
            <Icon name="quote" className="h-4 w-4" /> {quotes.length ? "Another quote" : "Create a quote"}
          </Link>
        </CardBody>
      ) : quotes.length === 0 ? (
        <CardBody><p className="text-sm text-ink-soft"><T>No quotes yet.</T></p></CardBody>
      ) : null}
    </Card>
  );
}
