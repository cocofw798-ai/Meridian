/**
 * Money is stored as integer minor units (cents) plus an ISO currency code.
 * These helpers convert between what people type ("1.250,50", "99") and
 * minor units using string arithmetic only: no floating point anywhere.
 */

/** Decimal places used by a currency (EUR 2, JPY 0, KWD 3). */
export function fractionDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** `locale` is for pages in the customer's language ("nl-NL" gives "€ 4.850,00"). */
export function formatMoney(minor: number, currency: string, opts: { compact?: boolean; locale?: string } = {}): string {
  const digits = fractionDigits(currency);
  const major = minor / 10 ** digits; // display only
  try {
    return new Intl.NumberFormat(opts.locale ?? "en", {
      style: "currency",
      currency,
      // Compact (summaries): "€12.8K", or whole amounts like "€6,150" below that.
      ...(opts.compact && Math.abs(major) >= 10000
        ? { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }
        : opts.compact
          ? { minimumFractionDigits: 0, maximumFractionDigits: 0 }
          : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(digits)}`;
  }
}

/**
 * Normalize what people type to "1250.50"-style text, accepting both
 * "1.250,50" and "1,250.50":
 *   - with both "," and ".", the last one is the decimal separator;
 *   - a single separator followed by exactly three digits ("1.250") is a
 *     thousands separator; otherwise it is the decimal separator;
 *   - a separator that appears more than once is a thousands separator.
 */
function normalizeDecimal(input: string): string | null {
  if (input.includes("-")) return null; // no negative amounts
  const s = input.replace(/[\s\u00a0'’]/g, "").replace(/^[^\d.,]+|[^\d.,]+$/g, "");
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const commas = (s.match(/,/g) ?? []).length;
  const dots = (s.match(/\./g) ?? []).length;
  let decimal: "," | "." | null = null;
  if (commas && dots) decimal = s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : ".";
  else if (commas === 1 || dots === 1) {
    const sep = commas ? "," : ".";
    const tail = s.slice(s.indexOf(sep) + 1);
    decimal = tail.length === 3 && s.indexOf(sep) > 0 ? null : sep;
  }
  if (decimal === null) return s.replace(/[.,]/g, "");
  const at = s.lastIndexOf(decimal);
  const head = s.slice(0, at).replace(/[.,]/g, "") || "0";
  const tail = s.slice(at + 1);
  if (/[.,]/.test(tail)) return null;
  return tail ? `${head}.${tail}` : head;
}

/** Parse an amount to minor units, or null if it isn't a valid amount. */
export function parseMoney(input: string, currency: string): number | null {
  const n = normalizeDecimal(input.trim());
  if (n === null) return null;
  const digits = fractionDigits(currency);
  const [whole, frac = ""] = n.split(".");
  if (frac.length > digits || whole.length > 12) return null;
  const minor = Number(whole) * 10 ** digits + Number(frac.padEnd(digits, "0") || "0");
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Quantity with at most two decimals, returned as a plain decimal string. */
export function parseQuantity(input: string): string | null {
  const n = normalizeDecimal(input.trim() || "1");
  if (n === null) return null;
  const [whole, frac = ""] = n.split(".");
  if (frac.length > 2 || whole.length > 7) return null;
  const value = frac ? `${Number(whole)}.${frac}` : String(Number(whole));
  return Number(value) > 0 ? value : null;
}

/** "21" or "5,5" (%) to basis points (2100, 550). Empty means 0. */
export function parsePercentToBp(input: string): number | null {
  const n = normalizeDecimal(input.replace("%", "").trim() || "0");
  if (n === null) return null;
  const [whole, frac = ""] = n.split(".");
  if (frac.length > 2 || whole.length > 3) return null;
  const bp = Number(whole) * 100 + Number(frac.padEnd(2, "0") || "0");
  return bp <= 10000 ? bp : null;
}

export function formatQuantity(q: number | string, locale?: string): string {
  if (!locale || locale === "en") return String(Number(q));
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false }).format(Number(q));
}

export function formatPercent(bp: number, locale?: string): string {
  if (!locale || locale === "en") return `${bp / 100}%`;
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(bp / 10000);
}

/** Minor units to the plain text people type, for form defaults. */
export function minorToInput(minor: number, currency: string): string {
  const digits = fractionDigits(currency);
  if (digits === 0) return String(minor);
  const s = String(minor).padStart(digits + 1, "0");
  return `${s.slice(0, -digits)}.${s.slice(-digits)}`;
}
