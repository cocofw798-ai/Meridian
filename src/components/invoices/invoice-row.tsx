import Link from "next/link";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { InvoiceListItem } from "@/modules/invoices/queries";
import { badgeStatus, balanceMinor, INVOICE_STATUS_META, invoiceNumber, todayIn } from "@/modules/invoices/status";

export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short" });
}

/** Whole days from today (in the business's timezone) until a due date. */
function daysToDue(due: string, timeZone: string): number {
  return Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${todayIn(timeZone)}T00:00:00Z`)) / 86_400_000);
}

/** "Due in 5 days" or "12 days late", with a dot that warms as the day nears. */
function DueLine({ due, timeZone }: { due: string; timeZone: string }) {
  const d = daysToDue(due, timeZone);
  const tone = d < 0 ? "brick" : d <= 3 ? "saffron" : "line";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5",
        tone === "brick" ? "text-brick-700" : tone === "saffron" ? "text-saffron-700" : "text-ink-faint",
      )}
    >
      <span
        aria-hidden
        className={cn("h-1.5 w-1.5 rounded-full", tone === "brick" ? "bg-brick-500" : tone === "saffron" ? "bg-saffron-500" : "bg-line")}
      />
      {d < -1 ? (
        <T vars={{ n: -d }}>{"{n} days late"}</T>
      ) : d === -1 ? (
        <T>1 day late</T>
      ) : d === 0 ? (
        <T>Due today</T>
      ) : d === 1 ? (
        <T>Due tomorrow</T>
      ) : (
        <T vars={{ n: d }}>{"Due in {n} days"}</T>
      )}
    </span>
  );
}

export function InvoiceRow({ orgId, invoice, index, timeZone }: { orgId: string; invoice: InvoiceListItem; index: number; timeZone: string }) {
  const status = badgeStatus(invoice, timeZone);
  const credit = invoice.creditFor !== null;
  const open = status === "sent" || status === "overdue" || status === "partial";
  const meta = INVOICE_STATUS_META[status];
  const settled = invoice.paidMinor + invoice.creditedMinor;
  const share = invoice.totalMinor > 0 ? Math.min(1, settled / invoice.totalMinor) : 0;
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link
        href={`/o/${orgId}/invoices/${invoice.id}`}
        className="group relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5"
      >
        <Avatar name={invoice.customerName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{invoice.title}</p>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            <span className="font-mono text-xs text-ink-faint">{invoiceNumber(invoice.number)}</span> · {invoice.customerName}
          </p>
          {open && (invoice.dueDate || status === "partial") ? (
            <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {invoice.dueDate ? <DueLine due={invoice.dueDate} timeZone={timeZone} /> : null}
              {status === "partial" ? (
                <span className="inline-flex items-center gap-2 text-ink-faint">
                  <span aria-hidden className="block h-1 w-16 overflow-hidden rounded-full bg-muted">
                    <span className="animate-grow-x block h-full rounded-full bg-sky-400" style={{ width: `${Math.max(4, share * 100)}%` }} />
                  </span>
                  <T vars={{ amount: formatMoney(balanceMinor(invoice), invoice.currencyCode) }}>{"{amount} left"}</T>
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={cn("font-semibold tabular-nums", status === "void" && "text-ink-faint line-through")}>
            {credit ? "−" : ""}
            {formatMoney(invoice.totalMinor, invoice.currencyCode)}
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
