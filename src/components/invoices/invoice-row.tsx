import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { InvoiceListItem } from "@/modules/invoices/queries";
import { displayStatus, INVOICE_STATUS_META, invoiceNumber, type InvoiceDisplayStatus } from "@/modules/invoices/status";

const ACCENT: Record<InvoiceDisplayStatus, string> = {
  draft: "bg-line",
  sent: "bg-amber-400",
  overdue: "bg-red-500",
  paid: "bg-brand-500",
  void: "bg-line",
};

export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short" });
}

export function InvoiceRow({ orgId, invoice, index, timeZone }: { orgId: string; invoice: InvoiceListItem; index: number; timeZone: string }) {
  const status = displayStatus(invoice.status, invoice.dueDate, timeZone);
  const meta = INVOICE_STATUS_META[status];
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link href={`/o/${orgId}/invoices/${invoice.id}`} className="relative flex items-center gap-3 py-3.5 pr-4 pl-5 transition-colors hover:bg-muted/60 sm:pr-5">
        <span aria-hidden className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${ACCENT[status]}`} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{invoice.title}</p>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            <span className="font-mono text-xs text-ink-faint">{invoiceNumber(invoice.number)}</span> · {invoice.customerName}
            {invoice.dueDate && (status === "sent" || status === "overdue") ? ` · due ${shortDate(invoice.dueDate)}` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`font-semibold tabular-nums ${status === "void" ? "text-ink-faint line-through" : ""}`}>
            {formatMoney(invoice.totalMinor, invoice.currencyCode)}
          </span>
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
        </div>
      </Link>
    </li>
  );
}
