import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { InvoiceListItem } from "@/modules/invoices/queries";
import { badgeStatus, balanceMinor, INVOICE_STATUS_META, invoiceNumber } from "@/modules/invoices/status";

export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short" });
}

export function InvoiceRow({ orgId, invoice, index, timeZone }: { orgId: string; invoice: InvoiceListItem; index: number; timeZone: string }) {
  const status = badgeStatus(invoice, timeZone);
  const credit = invoice.creditFor !== null;
  const open = status === "sent" || status === "overdue" || status === "partial";
  const meta = INVOICE_STATUS_META[status];
  return (
    <li className="animate-enter" style={stagger(Math.min(index, 10))}>
      <Link href={`/o/${orgId}/invoices/${invoice.id}`} className="relative flex items-center gap-3 py-3.5 pr-4 pl-4 sm:pl-5 transition-colors hover:bg-muted/60 sm:pr-5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{invoice.title}</p>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            <span className="font-mono text-xs text-ink-faint">{invoiceNumber(invoice.number)}</span> · {invoice.customerName}
            {invoice.dueDate && open ? ` · due ${shortDate(invoice.dueDate)}` : ""}
            {open && status === "partial" ? ` · ${formatMoney(balanceMinor(invoice), invoice.currencyCode)} left` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`font-semibold tabular-nums ${status === "void" ? "text-ink-faint line-through" : ""}`}>
            {credit ? "−" : ""}
            {formatMoney(invoice.totalMinor, invoice.currencyCode)}
          </span>
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
        </div>
      </Link>
    </li>
  );
}
