import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SelectField, SubmitButton } from "@/components/ui/action-form";
import { formatMoney } from "@/lib/money";
import type { ActionState } from "@/lib/action-state";
import { depositMinor } from "@/modules/invoices/status";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const CHOICES = [10, 20, 25, 30, 40, 50];

/** Pick the share asked for upfront on a draft quote or invoice. */
export function DepositForm({
  action,
  orgId,
  parentField,
  parentId,
  depositPercent,
  totalMinor,
  currency,
}: {
  action: Action;
  orgId: string;
  parentField: "quoteId" | "invoiceId";
  parentId: string;
  depositPercent: number | null;
  totalMinor: number;
  currency: string;
}) {
  const choices = depositPercent && !CHOICES.includes(depositPercent) ? [...CHOICES, depositPercent].sort((a, b) => a - b) : CHOICES;
  const options = [
    { value: "", label: "No deposit" },
    ...choices.map((p) => ({
      value: String(p),
      label: totalMinor > 0 ? `${p}% upfront (${formatMoney(depositMinor(totalMinor, p), currency)})` : `${p}% upfront`,
    })),
  ];
  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name={parentField} value={parentId} />
      <SelectField
        name="depositPercent"
        label="Deposit"
        hint="The customer sees it as the first amount to pay."
        defaultValue={depositPercent ? String(depositPercent) : ""}
        options={options}
      />
      <SubmitButton variant="secondary" className="w-full" pendingLabel="Saving…"><T>Save deposit</T></SubmitButton>
    </ActionForm>
  );
}
