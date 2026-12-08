import { TextAreaField, TextField } from "@/components/ui/action-form";

type Defaults = {
  title?: string;
  customerName?: string;
  customerEmail?: string | null;
  notes?: string | null;
  validUntil?: string | null;
};

export function QuoteFields({ defaults }: { defaults?: Defaults }) {
  return (
    <>
      <TextField name="title" label="What is it for?" placeholder="Kitchen renovation" defaultValue={defaults?.title} required maxLength={200} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="customerName" label="Customer name" defaultValue={defaults?.customerName} required maxLength={200} autoComplete="off" />
        <TextField name="customerEmail" label="Customer email" hint="Optional" type="email" inputMode="email" defaultValue={defaults?.customerEmail} maxLength={254} autoComplete="off" />
      </div>
      <TextField name="validUntil" label="Valid until" hint="After this date the customer can no longer accept." type="date" defaultValue={defaults?.validUntil} />
      <TextAreaField name="notes" label="Note to the customer" hint="Optional. Payment terms, what's included, start date…" defaultValue={defaults?.notes} rows={3} maxLength={5000} />
    </>
  );
}
