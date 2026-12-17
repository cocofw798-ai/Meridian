import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { invoiceNumber, INVOICE_STATUS_META } from "@/modules/invoices/status";
import { STATUS_META as LEAD_STATUS_META } from "@/modules/leads/status";
import { QUOTE_STATUS_META, quoteNumber } from "@/modules/quotes/status";
import type { SearchKind, SearchResult } from "@/modules/search/types";

export const SEARCH_GROUPS: {
  kind: SearchKind;
  label: string;
  icon: IconName;
  path: string;
}[] = [
  {
    kind: "customer",
    label: "Customers",
    icon: "customers",
    path: "customers",
  },
  { kind: "lead", label: "Inquiries", icon: "leads", path: "leads" },
  { kind: "quote", label: "Quotes", icon: "quote", path: "quotes" },
  { kind: "invoice", label: "Invoices", icon: "receipt", path: "invoices" },
];

export function badge(r: SearchResult): { label: string; tone: BadgeTone } | null {
  if (!r.status) return null;
  if (r.kind === "lead")
    return LEAD_STATUS_META[r.status as keyof typeof LEAD_STATUS_META] ?? null;
  if (r.kind === "quote")
    return (
      QUOTE_STATUS_META[r.status as keyof typeof QUOTE_STATUS_META] ?? null
    );
  if (r.kind === "invoice")
    return (
      INVOICE_STATUS_META[r.status as keyof typeof INVOICE_STATUS_META] ?? null
    );
  return null;
}

/** Search results grouped by kind, each linking to its page. */
export function SearchResults({
  orgId,
  results,
}: {
  orgId: string;
  results: SearchResult[];
}) {
  return (
    <div className="mt-6 space-y-5">
      {SEARCH_GROUPS.map((g, gi) => {
        const rows = results.filter((r) => r.kind === g.kind);
        if (rows.length === 0) return null;
        return (
          <section key={g.kind} className="animate-enter" style={stagger(gi)}>
            <h2 className="mb-2 px-1 text-xs font-medium tracking-[0.12em] text-ink-faint uppercase">
              {g.label}
            </h2>
            <Card className="overflow-hidden">
              <ul className="divide-y divide-line/70">
                {rows.map((r) => {
                  const b = badge(r);
                  const num =
                    r.kind === "quote" && r.number
                      ? quoteNumber(r.number)
                      : r.kind === "invoice"
                        ? invoiceNumber(r.number)
                        : null;
                  return (
                    <li key={r.id}>
                      <Link
                        href={`/o/${orgId}/${g.path}/${r.id}`}
                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 sm:px-5"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
                          <Icon name={g.icon} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">
                            {r.title}
                          </span>
                          {num || r.subtitle ? (
                            <span className="block truncate text-sm text-ink-soft">
                              {[num, r.subtitle].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          {r.totalMinor !== null && r.currencyCode ? (
                            <span className="text-sm font-semibold tabular-nums">
                              {formatMoney(r.totalMinor, r.currencyCode, {
                                compact: true,
                              })}
                            </span>
                          ) : null}
                          {b ? <Badge tone={b.tone}>{b.label}</Badge> : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}
