import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import { createCreditNote } from "@/modules/invoices/actions";
import type { CreditNoteSummary } from "@/modules/invoices/queries";
import { INVOICE_STATUS_META, invoiceNumber } from "@/modules/invoices/status";

/** On a sent invoice: its credit notes, and a way to make one. */
export function CreditNotesCard({
  orgId,
  invoiceId,
  currency,
  notes,
  canCreate,
}: {
  orgId: string;
  invoiceId: string;
  currency: string;
  notes: CreditNoteSummary[];
  canCreate: boolean;
}) {
  if (!notes.length && !canCreate) return null;
  return (
    <Card>
      <CardHeader
        title="Credit notes"
        description={
          notes.length
            ? "Corrections to this invoice."
            : "A mistake, or a discount afterwards? A sent invoice can't change: a credit note takes off part or all of it."
        }
      />
      {notes.length ? (
        <ul className="divide-y divide-line/70">
          {notes.map((n) => {
            const meta = INVOICE_STATUS_META[n.status];
            return (
              <li key={n.id}>
                <Link href={`/o/${orgId}/invoices/${n.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                  <span className="min-w-0 flex-1 font-mono text-xs text-ink-soft">{invoiceNumber(n.number)}</span>
                  <span className="flex flex-col items-end gap-1">
                    <span className={`text-sm font-semibold tabular-nums ${n.status === "void" ? "text-ink-faint line-through" : ""}`}>
                      −{formatMoney(n.totalMinor, currency)}
                    </span>
                    <Badge tone={meta.tone}>{n.status === "issued" ? "Issued" : meta.label}</Badge>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      {canCreate ? (
        <CardBody className={notes.length ? "border-t border-line/70" : undefined}>
          <ActionForm action={createCreditNote} hideSuccess className="space-y-2">
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="invoiceId" value={invoiceId} />
            <SubmitButton variant="secondary" className="w-full" pendingLabel="Making it…">
              <Icon name="receipt" className="h-4 w-4" /> <T>Make a credit note</T>
            </SubmitButton>
          </ActionForm>
        </CardBody>
      ) : null}
    </Card>
  );
}
