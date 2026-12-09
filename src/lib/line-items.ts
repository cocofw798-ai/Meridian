import { z } from "zod";
import { parseMoney, parsePercentToBp, parseQuantity } from "@/lib/money";

/** Text inputs of a quote or invoice line. */
export const lineItemText = z.object({
  description: z.string().trim().min(1, "Describe the work or item.").max(500),
  quantity: z.string().trim().max(20),
  unitPrice: z.string().trim().min(1, "Enter a price.").max(30),
  taxRate: z.string().trim().max(10),
});

export const LINE_ITEM_FIELDS = ["description", "quantity", "unitPrice", "taxRate"];

export type LineItemRow = { description: string; quantity: number; unit_price_minor: number; tax_rate_bp: number };

/** Parse a line's text inputs into database values, or field errors. */
export function parseLineItem(
  values: Record<string, string>,
  currency: string,
): { data: LineItemRow; error?: undefined } | { data?: undefined; error: Record<string, string[] | undefined> } {
  const text = lineItemText.safeParse(values);
  if (!text.success) return { error: z.flattenError(text.error).fieldErrors };
  const quantity = parseQuantity(text.data.quantity);
  const unitPrice = parseMoney(text.data.unitPrice, currency);
  const taxRate = parsePercentToBp(text.data.taxRate);
  const fieldErrors: Record<string, string[]> = {};
  if (quantity === null) fieldErrors.quantity = ["Use a number above 0, like 1 or 2.5."];
  if (unitPrice === null) fieldErrors.unitPrice = ["Enter an amount, like 120 or 99.50."];
  if (taxRate === null) fieldErrors.taxRate = ["Use a percentage from 0 to 100."];
  if (quantity === null || unitPrice === null || taxRate === null) return { error: fieldErrors };
  return {
    // At most two decimals, so the JSON number round-trips exactly into numeric(12,2).
    data: { description: text.data.description, quantity: Number(quantity), unit_price_minor: unitPrice, tax_rate_bp: taxRate },
  };
}
