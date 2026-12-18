import { MoneySummary, type Segment } from "@/components/docs/money-summary";
import { T } from "@/components/i18n/lang-provider";
import { formatMoney } from "@/lib/money";
import type { LeadsSummary } from "@/modules/leads/summary";

/** Pipeline money on the dark panel: what open leads are worth, where they stand, who waits on you. */
export function LeadsSummaryPanel({
  s,
  won,
  currency,
  listHref,
}: {
  s: LeadsSummary;
  won: { count: number; valueMinor: number };
  currency: string;
  /** Builds the list link for a status ("new", "won"…). */
  listHref: (status: string) => string;
}) {
  const segments: Segment[] = [
    { key: "new", label: "New", value: s.counts.new, shown: String(s.counts.new), bar: "bg-sky-400", href: listHref("new") },
    { key: "contacted", label: "Contacted", value: s.counts.contacted, shown: String(s.counts.contacted), bar: "bg-violet-400", href: listHref("contacted") },
    { key: "quoted", label: "Quoted", value: s.counts.quoted, shown: String(s.counts.quoted), bar: "bg-amber-400", href: listHref("quoted") },
  ];
  return (
    <MoneySummary
      label="Open in quotes"
      totalMinor={s.openValueMinor}
      currency={currency}
      note={
        <T vars={{ n: s.openCount, w: s.newThisWeek }}>{s.openCount === 1 ? "{n} open lead · {w} new this week" : "{n} open leads · {w} new this week"}</T>
      }
      barLabel={s.openCount ? "Where they are" : "New inquiries show up here"}
      segments={segments}
      side={[
        {
          icon: "clock",
          label: "Waiting on you",
          value: String(s.waiting),
          note:
            s.oldestWaitingDays !== null ? (
              <T vars={{ n: s.oldestWaitingDays }}>{s.oldestWaitingDays === 1 ? "oldest 1 day" : "oldest {n} days"}</T>
            ) : (
              "All answered"
            ),
          tone: s.waiting ? "warn" : undefined,
        },
        {
          icon: "trendingUp",
          label: "Won this month",
          value: formatMoney(won.valueMinor, currency, { compact: true }),
          note: <T vars={{ n: won.count }}>{won.count === 1 ? "{n} lead" : "{n} leads"}</T>,
        },
      ]}
    />
  );
}
