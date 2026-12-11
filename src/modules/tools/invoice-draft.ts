/**
 * The free invoice maker (/tools/invoice-maker): an invoice someone fills in
 * without an account. It lives in their browser only. The totals follow the
 * same rules as Meridian invoices (each line rounded, then tax per line), so
 * moving to Meridian later gives the same numbers.
 */
import { parseMoney, parsePercentToBp, parseQuantity } from "@/lib/money";
import { PAPER_INTL, isPaperLang, type PaperLang } from "@/modules/tools/paper-labels";

export type DraftLine = { id: string; description: string; quantity: string; price: string; vat: string };

export type InvoiceDraft = {
  from: { name: string; details: string };
  to: { name: string; details: string };
  number: string;
  /** "2026-12-11", or words like "Today" on the example pages. */
  issueDate: string;
  dueDate: string;
  currency: string;
  lines: DraftLine[];
  notes: string;
  /** "Made with Meridian" at the bottom. */
  badge: boolean;
  /** Language of the words printed on it; English when not set. */
  lang?: PaperLang;
};

export const CURRENCIES = ["EUR", "GBP", "USD", "CHF", "SEK", "DKK", "NOK", "PLN", "CZK"] as const;

export const DRAFT_KEY = "meridian-invoice-maker";

/** Keys for the line list; only need to be unique on this page. */
let next = 0;
export function lineId() {
  next += 1;
  return `l${next}`;
}

export function emptyLine(vat = ""): DraftLine {
  return { id: lineId(), description: "", quantity: "1", price: "", vat };
}

export function emptyDraft(today: string, due: string): InvoiceDraft {
  return {
    from: { name: "", details: "" },
    to: { name: "", details: "" },
    number: "1",
    issueDate: today,
    dueDate: due,
    currency: "EUR",
    lines: [emptyLine()],
    notes: "",
    badge: true,
  };
}

export type ComputedLine = {
  id: string;
  description: string;
  quantity: string | null;
  priceMinor: number | null;
  vatBp: number | null;
  subtotalMinor: number;
  taxMinor: number;
  /** Shown on the invoice: has a description or a price. */
  shown: boolean;
};

/** Hundredths of a unit: "1.5" → 150. Quantities have at most two decimals. */
function hundredths(q: string): number {
  const [whole, frac = ""] = q.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function computeLine(line: DraftLine, currency: string): ComputedLine {
  const quantity = parseQuantity(line.quantity);
  const priceMinor = line.price.trim() ? parseMoney(line.price, currency) : null;
  const vatBp = parsePercentToBp(line.vat);
  const subtotalMinor = quantity && priceMinor !== null ? Math.round((hundredths(quantity) * priceMinor) / 100) : 0;
  const taxMinor = vatBp ? Math.round((subtotalMinor * vatBp) / 10000) : 0;
  return {
    id: line.id,
    description: line.description.trim(),
    quantity,
    priceMinor,
    vatBp,
    subtotalMinor,
    taxMinor,
    shown: Boolean(line.description.trim() || line.price.trim()),
  };
}

export function computeInvoice(draft: InvoiceDraft) {
  const lines = draft.lines.map((l) => computeLine(l, draft.currency));
  const shown = lines.filter((l) => l.shown);
  const subtotalMinor = shown.reduce((s, l) => s + l.subtotalMinor, 0);
  // Tax per rate, as invoices in most of Europe show it.
  const byRate = new Map<number, number>();
  for (const l of shown) if (l.vatBp) byRate.set(l.vatBp, (byRate.get(l.vatBp) ?? 0) + l.taxMinor);
  const taxes = [...byRate.entries()].sort((a, b) => b[0] - a[0]).map(([bp, minor]) => ({ bp, minor }));
  const taxMinor = taxes.reduce((s, t) => s + t.minor, 0);
  return { lines: shown, all: lines, subtotalMinor, taxes, taxMinor, totalMinor: subtotalMinor + taxMinor };
}

/** Reads a saved draft; anything unexpected gives null so the maker starts clean. */
export function parseDraft(raw: string | null): InvoiceDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<InvoiceDraft>;
    const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
    if (!d || typeof d !== "object" || !Array.isArray(d.lines)) return null;
    const currency = CURRENCIES.includes(d.currency as (typeof CURRENCIES)[number]) ? (d.currency as string) : "EUR";
    return {
      from: { name: str(d.from?.name, 200), details: str(d.from?.details) },
      to: { name: str(d.to?.name, 200), details: str(d.to?.details) },
      number: str(d.number, 40),
      issueDate: str(d.issueDate, 20),
      dueDate: str(d.dueDate, 20),
      currency,
      lines: d.lines.slice(0, 60).map((l) => ({
        id: lineId(),
        description: str(l?.description, 500),
        quantity: str(l?.quantity, 20),
        price: str(l?.price, 30),
        vat: str(l?.vat, 10),
      })),
      notes: str(d.notes),
      badge: d.badge !== false,
      ...(isPaperLang(d.lang) && d.lang !== "en" ? { lang: d.lang } : {}),
    };
  } catch {
    return null;
  }
}

/** "2026-12-11" as "11 Dec 2026"; anything else as typed. */
export function showDate(value: string, lang: PaperLang = "en"): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value || "—";
  const d = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(PAPER_INTL[lang], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

/** Today and today + `days`, as "YYYY-MM-DD" in the visitor's own time zone. */
export function localDates(days: number): { today: string; due: string } {
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const now = new Date();
  const later = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return { today: iso(now), due: iso(later) };
}
