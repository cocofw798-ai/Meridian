import { SelectField, TextField } from "@/components/ui/action-form";
import { CURRENCY_CODES, TIMEZONES } from "@/lib/locale-options";

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });

const currencyOptions = CURRENCY_CODES.map((code) => ({
  value: code,
  label: `${code} · ${currencyNames.of(code) ?? code}`,
}));
const timezoneOptions = TIMEZONES.map((tz) => ({ value: tz, label: tz.replaceAll("_", " ") }));

export function OrganizationFields({
  defaults,
  disabled,
}: {
  defaults?: { name?: string; currencyCode?: string; timezone?: string };
  disabled?: boolean;
}) {
  return (
    <>
      <TextField
        name="name"
        label="Business name"
        defaultValue={defaults?.name}
        required
        maxLength={120}
        autoComplete="organization"
        disabled={disabled}
      />
      <SelectField
        name="currencyCode"
        label="Currency"
        options={currencyOptions}
        defaultValue={defaults?.currencyCode ?? "EUR"}
        hint="Used for quotes and invoices later."
        disabled={disabled}
      />
      <SelectField
        name="timezone"
        label="Timezone"
        options={timezoneOptions}
        defaultValue={defaults?.timezone ?? "UTC"}
        disabled={disabled}
      />
    </>
  );
}
