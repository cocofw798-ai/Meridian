import { CheckboxField, SelectField, TextField } from "@/components/ui/action-form";

export function ItemFields({
  currency,
  defaults,
  options,
}: {
  currency: string;
  defaults?: { description?: string; quantity?: string; unitPrice?: string; taxRate?: string; package?: string; optional?: boolean };
  /** Quotes after the options migration: which option the line is in, and whether it's an extra. */
  options?: { names: string[] | null };
}) {
  return (
    <>
      <TextField name="description" label="Description" placeholder="Labour, materials, call-out fee…" defaultValue={defaults?.description} required maxLength={500} autoComplete="off" />
      <div className="grid grid-cols-[1fr_1.6fr_1fr] gap-2.5">
        <TextField name="quantity" label="Qty" inputMode="decimal" placeholder="1" defaultValue={defaults?.quantity} maxLength={20} autoComplete="off" />
        <TextField name="unitPrice" label={`Price (${currency})`} inputMode="decimal" placeholder="0.00" defaultValue={defaults?.unitPrice} required maxLength={30} autoComplete="off" />
        <TextField name="taxRate" label="Tax %" inputMode="decimal" placeholder="0" defaultValue={defaults?.taxRate} maxLength={10} autoComplete="off" />
      </div>
      {options ? (
        <>
          <input type="hidden" name="withOptions" value="1" />
          {options.names ? (
            <SelectField
              name="package"
              label="Part of"
              defaultValue={defaults?.package ?? ""}
              options={[{ value: "", label: "Every option" }, ...options.names.map((n, i) => ({ value: String(i + 1), label: `${n} only` }))]}
            />
          ) : null}
          <CheckboxField
            name="optional"
            label="Optional extra"
            hint="The customer can tick it to add it. It's not in the total until they do."
            defaultChecked={defaults?.optional}
          />
        </>
      ) : null}
    </>
  );
}
