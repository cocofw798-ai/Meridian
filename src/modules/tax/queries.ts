import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

const PAGE = 1000;

export type RateLine = { rateBp: number; netMinor: number; taxMinor: number };

export type QuarterSummary = {
  quarter: 1 | 2 | 3 | 4;
  /** First and last day, YYYY-MM-DD. */
  from: string;
  to: string;
  invoiceCount: number;
  creditNoteCount: number;
  /** Sales without VAT, credit notes taken off. */
  salesNetMinor: number;
  /** VAT on those sales. */
  salesTaxMinor: number;
  byRate: RateLine[];
  expenseCount: number;
  /** Expenses without VAT. */
  expensesNetMinor: number;
  /** VAT paid on expenses. */
  expensesTaxMinor: number;
};

export type TaxYear = {
  year: number;
  currencyCode: string;
  quarters: QuarterSummary[];
  /** False until the expenses migration has run. */
  expensesReady: boolean;
  /** Documents in another currency, left out of the sums. */
  otherCurrencyCount: number;
};

const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204"]);

function quarterOf(day: string): 1 | 2 | 3 | 4 {
  return (Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

const LAST_DAY = ["03-31", "06-30", "09-30", "12-31"];

/**
 * Sales, VAT and costs per quarter of one year, by the date on the
 * invoice (issued, not paid) and the date of each expense. Drafts and
 * void invoices are left out; credit notes count against the quarter
 * they were issued in. Row-level security limits it to the caller's own
 * organization.
 */
export async function getTaxYear(orgId: string, year: number): Promise<TaxYear> {
  const { organization } = await getOrganizationContext(orgId);
  const cur = organization.currencyCode;
  const supabase = await createClient();

  type InvoiceRow = {
    status: string;
    issue_date: string | null;
    currency_code: string;
    invoice_items: { subtotal_minor: number; tax_minor: number; tax_rate_bp: number }[];
  };
  const invoices: InvoiceRow[] = [];
  // Credit notes ("issued") arrive with a later migration: until it has
  // run the status doesn't exist, so ask without it.
  let statuses: Array<"sent" | "paid" | "issued"> = ["sent", "paid", "issued"];
  for (let from = 0; ; from += PAGE) {
    const page = () =>
      supabase
        .from("invoices")
        .select("status, issue_date, currency_code, invoice_items(subtotal_minor, tax_minor, tax_rate_bp)")
        .eq("organization_id", orgId)
        .in("status", statuses)
        .gte("issue_date", `${year}-01-01`)
        .lte("issue_date", `${year}-12-31`)
        .order("issue_date", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
    let { data, error } = await page();
    if (error?.code === "22P02" && statuses.includes("issued")) {
      statuses = ["sent", "paid"];
      ({ data, error } = await page());
    }
    if (error || !data) throw new Error("Could not load invoices");
    invoices.push(...(data as InvoiceRow[]));
    if (data.length < PAGE) break;
  }

  type ExpenseRow = { spent_on: string; amount_minor: number; tax_minor: number; currency_code: string };
  const expenses: ExpenseRow[] = [];
  let expensesReady = true;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("expenses")
      .select("spent_on, amount_minor, tax_minor, currency_code")
      .eq("organization_id", orgId)
      .gte("spent_on", `${year}-01-01`)
      .lte("spent_on", `${year}-12-31`)
      .order("spent_on", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error && NOT_READY.has(error.code)) {
      expensesReady = false;
      break;
    }
    if (error || !data) throw new Error("Could not load expenses");
    expenses.push(...data);
    if (data.length < PAGE) break;
  }

  const quarters: QuarterSummary[] = ([1, 2, 3, 4] as const).map((q) => ({
    quarter: q,
    from: `${year}-${String((q - 1) * 3 + 1).padStart(2, "0")}-01`,
    to: `${year}-${LAST_DAY[q - 1]}`,
    invoiceCount: 0,
    creditNoteCount: 0,
    salesNetMinor: 0,
    salesTaxMinor: 0,
    byRate: [],
    expenseCount: 0,
    expensesNetMinor: 0,
    expensesTaxMinor: 0,
  }));
  let otherCurrencyCount = 0;

  for (const inv of invoices) {
    if (!inv.issue_date) continue;
    if (inv.currency_code !== cur) {
      otherCurrencyCount += 1;
      continue;
    }
    const q = quarters[quarterOf(inv.issue_date) - 1];
    const sign = inv.status === "issued" ? -1 : 1;
    if (sign < 0) q.creditNoteCount += 1;
    else q.invoiceCount += 1;
    for (const item of inv.invoice_items) {
      const net = sign * Number(item.subtotal_minor);
      const tax = sign * Number(item.tax_minor);
      q.salesNetMinor += net;
      q.salesTaxMinor += tax;
      let line = q.byRate.find((l) => l.rateBp === item.tax_rate_bp);
      if (!line) {
        line = { rateBp: item.tax_rate_bp, netMinor: 0, taxMinor: 0 };
        q.byRate.push(line);
      }
      line.netMinor += net;
      line.taxMinor += tax;
    }
  }
  for (const q of quarters) {
    q.byRate = q.byRate.filter((l) => l.netMinor !== 0 || l.taxMinor !== 0).sort((a, b) => b.rateBp - a.rateBp);
  }

  for (const e of expenses) {
    if (e.currency_code !== cur) {
      otherCurrencyCount += 1;
      continue;
    }
    const q = quarters[quarterOf(e.spent_on) - 1];
    q.expenseCount += 1;
    q.expensesNetMinor += Number(e.amount_minor) - Number(e.tax_minor);
    q.expensesTaxMinor += Number(e.tax_minor);
  }

  return { year, currencyCode: cur, quarters, expensesReady, otherCurrencyCount };
}
