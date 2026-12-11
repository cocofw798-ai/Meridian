import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import { setQuoteOptions } from "@/modules/quotes/actions";
import { DEFAULT_OPTION_NAMES } from "@/modules/quotes/options";
import type { QuoteItem, QuoteOptions } from "@/modules/quotes/queries";

/**
 * Good / Better / Best: while drafting, offer two or three options and
 * name them; once sent, what was offered and what the customer chose.
 */
export function OptionsCard({
  orgId,
  quoteId,
  options,
  items,
  editable,
  currency,
  customerFirstName,
  accepted,
}: {
  orgId: string;
  quoteId: string;
  options: QuoteOptions;
  items: QuoteItem[];
  editable: boolean;
  currency: string;
  customerFirstName: string;
  accepted: boolean;
}) {
  const names = options.names;
  const extras = items.filter((i) => i.optional);

  if (!editable) {
    if (!names && extras.length === 0) return null;
    const chosenExtras = extras.filter((i) => options.chosenExtras.includes(i.id));
    return (
      <Card>
        <CardHeader title="Options" />
        <CardBody className="space-y-2 text-sm">
          {names ? (
            <p>
              Offered {names.length} options: {names.join(", ")}.
              {options.recommended ? ` Recommended: ${names[options.recommended - 1]}.` : ""}
            </p>
          ) : null}
          {extras.length ? <p>{extras.length} optional {extras.length === 1 ? "extra" : "extras"}.</p> : null}
          {accepted ? (
            <p className="rounded-xl bg-brand-50 px-3 py-2.5 text-brand-900">
              {customerFirstName} chose{names ? ` ${names[(options.chosen ?? options.recommended ?? 1) - 1]}` : " the quote"}
              {chosenExtras.length
                ? ` with ${chosenExtras.map((i) => `${i.description} (${formatMoney(i.subtotalMinor + i.taxMinor, currency)})`).join(", ")}`
                : extras.length
                  ? ", without extras"
                  : ""}
              .
            </p>
          ) : null}
        </CardBody>
      </Card>
    );
  }

  const nameFields = (current: string[] | null) => (
    <>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <TextField
            key={i}
            name={`name${i + 1}`}
            label={i === 2 ? "Option 3 (optional)" : `Option ${i + 1}`}
            defaultValue={current ? (current[i] ?? "") : DEFAULT_OPTION_NAMES[i]}
            maxLength={60}
            autoComplete="off"
          />
        ))}
      </div>
      <SelectField
        name="recommended"
        label="Recommended"
        hint="Shown first and marked for the customer. Many people pick the middle one."
        defaultValue={String(options.recommended ?? (current ? "" : 2))}
        options={[{ value: "", label: "None" }, ...[1, 2, 3].map((n) => ({ value: String(n), label: `Option ${n}` }))]}
      />
    </>
  );

  return (
    <Card>
      <CardHeader
        title="Options for the customer"
        description={
          names
            ? "Open each line and choose which option it's part of. Lines in every option count for all of them."
            : "Offer two or three versions, like Good / Better / Best. The customer picks one when accepting."
        }
      />
      <CardBody className="space-y-4">
        {names ? (
          <>
            <ActionForm action={setQuoteOptions}>
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="quoteId" value={quoteId} />
              <input type="hidden" name="mode" value="set" />
              {nameFields(names)}
              <SubmitButton variant="secondary" size="sm"><T>Save options</T></SubmitButton>
            </ActionForm>
            <ActionForm action={setQuoteOptions} hideSuccess>
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="quoteId" value={quoteId} />
              <input type="hidden" name="mode" value="clear" />
              <SubmitButton variant="ghost" size="sm" className="-ml-3 text-ink-soft" pendingLabel="Removing…">
                <T>Stop offering options</T>
              </SubmitButton>
            </ActionForm>
          </>
        ) : (
          <details className="group">
            <summary className="inline-flex min-h-10 cursor-pointer list-none items-center rounded-xl border border-line px-3 text-sm font-medium hover:bg-muted [&::-webkit-details-marker]:hidden">
              <T>Offer options</T>
            </summary>
            <ActionForm action={setQuoteOptions} className="mt-3 space-y-4">
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="quoteId" value={quoteId} />
              <input type="hidden" name="mode" value="set" />
              {nameFields(null)}
              <SubmitButton size="sm"><T>Offer these options</T></SubmitButton>
            </ActionForm>
          </details>
        )}
        <p className="text-xs text-ink-soft">
          <T>Tip: mark a line as an optional extra (open the line) for add-ons the customer can tick, like a warranty or a finishing touch.</T>
        </p>
      </CardBody>
    </Card>
  );
}
