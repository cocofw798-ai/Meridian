import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ItemFields } from "@/components/quotes/item-fields";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { ActionState } from "@/lib/action-state";
import { formatMoney, formatPercent, formatQuantity, minorToInput } from "@/lib/money";
import { stagger } from "@/lib/motion";
import type { CatalogItem } from "@/modules/catalog/queries";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

export type LineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPriceMinor: number;
  taxRateBp: number;
  subtotalMinor: number;
  /** Quotes: the option the line belongs to (null = every option). */
  package?: number | null;
  /** Quotes: an extra the customer may add. */
  optional?: boolean;
};

/**
 * Lines of a quote or invoice, with totals. When editable, each line opens
 * into an edit form and a form at the bottom adds new lines.
 */
export function LineItemsCard({
  orgId,
  parentField,
  parentId,
  currency,
  items,
  totals,
  editable,
  lockedHint,
  actions,
  catalog = [],
  priceListHref,
  options,
}: {
  orgId: string;
  parentField: "quoteId" | "invoiceId";
  parentId: string;
  currency: string;
  items: LineItem[];
  totals: { subtotalMinor: number; taxMinor: number; totalMinor: number };
  editable: boolean;
  lockedHint?: string;
  actions: { add: Action; update: Action; remove: Action };
  catalog?: CatalogItem[];
  priceListHref?: string;
  /** Quotes after the options migration: option names (or null) and the total of each option. */
  options?: { names: string[] | null; recommended: number | null; totals: number[]; extrasMinor: number };
}) {
  const hidden = (
    <>
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name={parentField} value={parentId} />
    </>
  );
  const lastTax = items.at(-1)?.taxRateBp;

  return (
    <Card className="animate-enter" style={stagger(1)}>
      <CardHeader title="Lines" description={editable ? "Tap a line to change it." : lockedHint} />
      {items.length > 0 ? (
        <ol className="divide-y divide-line/70">
          {items.map((item, i) => {
            const row = (
              <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-ink-soft tabular-nums">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{item.description}</p>
                  <p className="mt-0.5 text-sm text-ink-soft tabular-nums">
                    {formatQuantity(item.quantity)} × {formatMoney(item.unitPriceMinor, currency)}
                    {item.taxRateBp ? ` · ${formatPercent(item.taxRateBp)} tax` : ""}
                  </p>
                  {(options?.names && item.package) || item.optional ? (
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      {options?.names && item.package ? (
                        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-800 ring-1 ring-violet-200">
                          {options.names[item.package - 1] ?? `Option ${item.package}`} only
                        </span>
                      ) : null}
                      {item.optional ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200"><T>Optional extra</T></span>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                <span className="font-semibold tabular-nums">{formatMoney(item.subtotalMinor, currency)}</span>
              </div>
            );
            return (
              <li key={item.id} className="animate-enter" style={stagger(i + 2)}>
                {editable ? (
                  <details className="group">
                    <summary className="cursor-pointer list-none transition-colors hover:bg-muted/60 [&::-webkit-details-marker]:hidden">{row}</summary>
                    <div className="space-y-3 border-t border-line/70 bg-muted/40 px-4 py-4 sm:px-5">
                      <ActionForm action={actions.update} hideSuccess>
                        {hidden}
                        <input type="hidden" name="itemId" value={item.id} />
                        <ItemFields
                          currency={currency}
                          options={options}
                          defaults={{
                            description: item.description,
                            quantity: formatQuantity(item.quantity),
                            unitPrice: minorToInput(item.unitPriceMinor, currency),
                            taxRate: String(item.taxRateBp / 100),
                            package: item.package ? String(item.package) : "",
                            optional: item.optional,
                          }}
                        />
                        <SubmitButton size="sm" pendingLabel="Saving…"><T>Save line</T></SubmitButton>
                      </ActionForm>
                      <ActionForm action={actions.remove} hideSuccess className="space-y-1">
                        {hidden}
                        <input type="hidden" name="itemId" value={item.id} />
                        <InlineFormMessage />
                        <SubmitButton variant="ghost" size="sm" className="-ml-3 text-red-700" pendingLabel="Removing…">
                          <Icon name="trash" className="h-4 w-4" /> <T>Remove line</T>
                        </SubmitButton>
                      </ActionForm>
                    </div>
                  </details>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <CardBody>
          <p className="text-sm text-ink-soft"><T>No lines yet. Add the work, materials or fees below.</T></p>
        </CardBody>
      )}
      {items.length > 0 ? (
        <div className="space-y-1 border-t border-line/70 bg-muted/40 px-4 py-3.5 text-sm sm:px-5">
          <p className="flex justify-between text-ink-soft"><span><T>Subtotal</T></span><span className="tabular-nums">{formatMoney(totals.subtotalMinor, currency)}</span></p>
          <p className="flex justify-between text-ink-soft"><span><T>Tax</T></span><span className="tabular-nums">{formatMoney(totals.taxMinor, currency)}</span></p>
          <p className="flex justify-between pt-1 text-base font-semibold">
            <span>{options?.names ? `Total (${options.names[(options.recommended ?? 1) - 1]})` : "Total"}</span>
            <span className="tabular-nums">{formatMoney(totals.totalMinor, currency)}</span>
          </p>
          {options?.names ? (
            <div className="mt-2 space-y-1 border-t border-line/70 pt-2">
              {options.names.map((n, i) => (
                <p key={n + i} className="flex justify-between text-ink-soft">
                  <span>
                    {n}
                    {options.recommended === i + 1 ? " · recommended" : ""}
                  </span>
                  <span className="tabular-nums">{formatMoney(options.totals[i] ?? 0, currency)}</span>
                </p>
              ))}
            </div>
          ) : null}
          {options && options.extrasMinor > 0 ? (
            <p className="pt-1 text-xs text-ink-soft">
              Optional extras ({formatMoney(options.extrasMinor, currency)}) count once the customer ticks them.
            </p>
          ) : null}
        </div>
      ) : null}
      {editable ? (
        <CardBody className="border-t border-line/70">
          {catalog.length > 0 ? (
            <div className="mb-5">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Icon name="zap" className="h-4 w-4 text-brand-600" /> <T>One-tap add</T></p>
              <div className="flex flex-wrap gap-2">
                {catalog.map((c) => (
                  <ActionForm key={c.id} action={actions.add} hideSuccess>
                    {hidden}
                    <input type="hidden" name="description" value={c.name} />
                    <input type="hidden" name="quantity" value="1" />
                    <input type="hidden" name="unitPrice" value={minorToInput(c.unitPriceMinor, currency)} />
                    <input type="hidden" name="taxRate" value={String(c.taxRateBp / 100)} />
                    <SubmitButton variant="secondary" size="sm" className="max-w-full" pendingLabel="Adding…">
                      <span className="truncate">{c.name}</span>
                      <span className="text-ink-soft tabular-nums">{formatMoney(c.unitPriceMinor, currency)}</span>
                    </SubmitButton>
                    <InlineFormMessage />
                  </ActionForm>
                ))}
              </div>
            </div>
          ) : priceListHref ? (
            <p className="mb-4 rounded-xl bg-muted/70 px-3 py-2.5 text-sm text-ink-soft">
              Tip: save the things you charge for often in your{" "}
              <a href={priceListHref} className="font-medium text-brand-700 hover:underline">price list</a> and add them here in one tap.
            </p>
          ) : null}
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon name="plus" className="h-4 w-4 text-brand-600" /> <T>Add a line</T></p>
          <ActionForm action={actions.add} hideSuccess>
            {hidden}
            <ItemFields currency={currency} options={options} defaults={{ taxRate: lastTax ? String(lastTax / 100) : "" }} />
            <SubmitButton variant="secondary" className="w-full sm:w-auto" pendingLabel="Adding…"><T>Add line</T></SubmitButton>
          </ActionForm>
        </CardBody>
      ) : null}
    </Card>
  );
}
