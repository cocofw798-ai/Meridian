import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";

export type Insights = {
  months: Array<{ month: string; paidMinor: number; invoicedMinor: number }>;
  outstandingMinor: number;
  overdueMinor: number;
  quotesSent: number;
  quotesWon: number;
  quotesLost: number;
  avgDaysToPaid: number | null;
  topCustomers: Array<{ name: string; paidMinor: number; invoices: number }>;
  /** Team only. */
  people: Array<{ userId: string; name: string; quotesSent: number; quotesWon: number; wonMinor: number; paidMinor: number }> | null;
};

type Raw = {
  months: Array<{ month: string; paid_minor: number; invoiced_minor: number }> | null;
  outstanding_minor: number;
  overdue_minor: number;
  quotes_sent: number;
  quotes_won: number;
  quotes_lost: number;
  avg_days_to_paid: number | null;
  top_customers: Array<{ name: string; paid_minor: number; invoices: number }>;
  people: Array<{ user_id: string; name: string; quotes_sent: number; quotes_won: number; won_minor: number; paid_minor: number }> | null;
};

/** Last 12 months, without example data. Null on Free (or before the plans migration). */
export async function getInsights(orgId: string): Promise<Insights | null> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_insights", { p_organization_id: orgId });
  if (error || !data) return null;
  const r = data as unknown as Raw;
  return {
    months: (r.months ?? []).map((m) => ({ month: m.month, paidMinor: Number(m.paid_minor), invoicedMinor: Number(m.invoiced_minor) })),
    outstandingMinor: Number(r.outstanding_minor),
    overdueMinor: Number(r.overdue_minor),
    quotesSent: Number(r.quotes_sent),
    quotesWon: Number(r.quotes_won),
    quotesLost: Number(r.quotes_lost),
    avgDaysToPaid: r.avg_days_to_paid === null ? null : Number(r.avg_days_to_paid),
    topCustomers: r.top_customers.map((c) => ({ name: c.name, paidMinor: Number(c.paid_minor), invoices: Number(c.invoices) })),
    people: r.people
      ? r.people.map((p) => ({
          userId: p.user_id,
          name: p.name,
          quotesSent: Number(p.quotes_sent),
          quotesWon: Number(p.quotes_won),
          wonMinor: Number(p.won_minor),
          paidMinor: Number(p.paid_minor),
        }))
      : null,
  };
}
