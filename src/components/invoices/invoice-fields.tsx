import { TextAreaField, TextField } from "@/components/ui/action-form";

type Defaults = { title?: string; customerName?: string; customerEmail?: string | null; customerAddress?: string | null; notes?: string | null; dueDate?: string | null };

/** `creditNote` leaves out the due date: nothing is due on a credit note. */
export function InvoiceFields({ defaults, termsDays, creditNote = false }: { defaults?: Defaults; termsDays: number; creditNote?: boolean }) {
  return (
    <>
      <TextField name="title" label="What is it for?" placeholder="Kitchen renovation" defaultValue={defaults?.title} required maxLength={200} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="customerName" label="Customer name" defaultValue={defaults?.customerName} required maxLength={200} autoComplete="off" />
        <TextField name="customerEmail" label="Customer email" hint="Optional" type="email" inputMode="email" defaultValue={defaults?.customerEmail} maxLength={254} autoComplete="off" />
      </div>
      <TextAreaField name="customerAddress" label="Customer address" hint="Optional. Needed on invoices to businesses in most of Europe." defaultValue={defaults?.customerAddress} rows={2} maxLength={500} />
      {creditNote ? (
        <input type="hidden" name="dueDate" value="" />
      ) : (
        <TextField name="dueDate" label="Due date" hint={`Leave empty to use your payment terms (${termsDays} days after sending).`} type="date" defaultValue={defaults?.dueDate} />
      )}
      <TextAreaField name="notes" label="Note to the customer" hint="Optional. Shown on the invoice." defaultValue={defaults?.notes} rows={3} maxLength={5000} />
    </>
  );
}
