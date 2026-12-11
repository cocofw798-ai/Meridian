import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { formatMoney, minorToInput } from "@/lib/money";
import { recordPayment, removePayment } from "@/modules/invoices/actions";
import type { InvoicePayment } from "@/modules/invoices/queries";

export const PAYMENT_METHODS: Array<{ value: string; label: string }> = [
  { value: "bank", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
];

function methodLabel(method: InvoicePayment["method"]): string | null {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? null;
}

export function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

/** Money received so far, and a form to add a deposit, a part, or the rest. */
export function PaymentsCard({
  orgId,
  invoiceId,
  currency,
  totalMinor,
  paidMinor,
  payments,
  canRecord,
  canRemove,
  suggestedMinor,
  suggestedIsDeposit,
  today,
}: {
  orgId: string;
  invoiceId: string;
  currency: string;
  totalMinor: number;
  paidMinor: number;
  payments: InvoicePayment[];
  canRecord: boolean;
  canRemove: boolean;
  suggestedMinor: number;
  suggestedIsDeposit: boolean;
  today: string;
}) {
  const pct = totalMinor > 0 ? Math.min(100, Math.round((paidMinor / totalMinor) * 100)) : 0;
  return (
    <Card>
      <CardHeader
        title="Payments"
        description={payments.length ? `${formatMoney(paidMinor, currency)} of ${formatMoney(totalMinor, currency)} received` : "Record deposits and part payments as they come in."}
      />
      {payments.length ? (
        <>
          <div className="px-4 pt-4 sm:px-5">
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Paid so far">
              <div className="h-full rounded-full bg-brand-500 transition-[width] duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <ul className="mt-3 divide-y divide-line/70 border-t border-line/70">
            {payments.map((p) => (
              <li key={p.id} className="px-4 py-3 sm:px-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                    <Icon name="check" className="h-4 w-4" strokeWidth={2.25} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium tabular-nums">{formatMoney(p.amountMinor, currency)}</span>
                    <span className="block text-xs text-ink-soft">
                      {shortDay(p.paidOn)}
                      {methodLabel(p.method) ? ` · ${methodLabel(p.method)}` : ""}
                    </span>
                    {p.note ? <span className="mt-0.5 block text-xs break-words text-ink-soft">{p.note}</span> : null}
                  </span>
                </div>
                {canRemove ? (
                  <div className="mt-1 pl-11">
                    <Confirm label="Remove…">
                      <ActionForm action={removePayment} hideSuccess className="space-y-2">
                        <input type="hidden" name="organizationId" value={orgId} />
                        <input type="hidden" name="paymentId" value={p.id} />
                        <SubmitButton variant="danger" size="sm" pendingLabel="Removing…"><T>Yes, remove this payment</T></SubmitButton>
                      </ActionForm>
                    </Confirm>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {canRecord ? (
        <CardBody className={payments.length ? "border-t border-line/70" : undefined}>
          <ActionForm action={recordPayment} className="space-y-3">
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="invoiceId" value={invoiceId} />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                name="amount"
                label={suggestedIsDeposit ? "Deposit received" : "Amount received"}
                inputMode="decimal"
                autoComplete="off"
                defaultValue={suggestedMinor > 0 ? minorToInput(suggestedMinor, currency) : ""}
              />
              <TextField name="paidOn" label="Date" type="date" max={today} defaultValue={today} />
            </div>
            <SelectField name="method" label="How was it paid?" defaultValue="bank" options={PAYMENT_METHODS} />
            <TextField name="note" label="Note (optional)" maxLength={200} placeholder="e.g. paid at the door" />
            <SubmitButton variant="secondary" className="w-full" pendingLabel="Saving…">
              <Icon name="plus" className="h-4 w-4" /> <T>Record payment</T>
            </SubmitButton>
          </ActionForm>
        </CardBody>
      ) : null}
    </Card>
  );
}
