import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { InvoiceListItem } from "@/modules/invoices/queries";
import { badgeStatus, INVOICE_STATUS_META, invoiceNumber } from "@/modules/invoices/status";

export function LinkedInvoices({
  orgId,
  invoices,
  newHref,
  canWrite,
  timeZone,
}: {
  orgId: string;
  invoices: InvoiceListItem[];
  newHref: string;
  canWrite: boolean;
  timeZone: string;
}) {
  return (
    <Card>
      <CardHeader title="Invoices" />
      {invoices.length > 0 ? (
        <ul className="divide-y divide-line/70">
          {invoices.map((inv) => {
            const meta = INVOICE_STATUS_META[badgeStatus(inv, timeZone)];
            return (
              <li key={inv.id}>
                <Link href={`/o/${orgId}/invoices/${inv.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{inv.title}</span>
                    <span className="font-mono text-xs text-ink-faint">{invoiceNumber(inv.number)}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="text-sm font-semibold tabular-nums">{inv.creditFor ? "−" : ""}{formatMoney(inv.totalMinor, inv.currencyCode)}</span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      {canWrite ? (
        <CardBody className={invoices.length ? "border-t border-line/70" : undefined}>
          <Link href={newHref} className={buttonClasses("secondary", "md", "w-full")}>
            <Icon name="receipt" className="h-4 w-4" /> <T>New invoice</T>
          </Link>
        </CardBody>
      ) : invoices.length === 0 ? (
        <CardBody><p className="text-sm text-ink-soft"><T>No invoices yet.</T></p></CardBody>
      ) : null}
    </Card>
  );
}
