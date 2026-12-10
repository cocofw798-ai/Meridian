/**
 * Meridian's plans. The limits here are enforced by the database
 * (supabase/migrations/20261221000100_plans.sql); keep the two in step.
 * Prices are in euro cents per month. Changing a price makes checkout create
 * a new Stripe price on its own; people already subscribed keep theirs until
 * they're moved in Stripe.
 */
/**
 * Early access: paid plans haven't started, so every business gets
 * everything in Team, free. The database decides this per business
 * (private.plan_launch); this flag only sets the words on public pages.
 * Turn it off in the same change as the migration that starts paid plans.
 */
export const EARLY_ACCESS = true;

export type PlanId = "free" | "pro" | "team";
export type PaidPlanId = Exclude<PlanId, "free">;

export type Plan = {
  id: PlanId;
  name: string;
  priceCents: number;
  blurb: string;
  people: number;
  /** Quotes and invoices a month, each. Null: no limit. */
  documents: number | null;
  /** What it adds over the plan before it. */
  features: string[];
};

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    priceCents: 0,
    blurb: "For everyone. Run your jobs from your phone.",
    people: 1,
    documents: 10,
    features: [
      "10 quotes and 10 invoices a month",
      "Leads, customers and your price list",
      "Quotes customers accept with one tap",
      "Inquiry link for your website and socials",
      "Scan-to-pay QR code on invoices",
      "Community and Markets",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceCents: 1500,
    blurb: "For a busy business that wants to look its best.",
    people: 3,
    documents: null,
    features: [
      "Unlimited quotes and invoices",
      "Up to 3 people",
      "Your brand colour on quotes and invoices",
      "No “Sent with Meridian” line",
      "Pay-online button with your own payment link",
      "Repeat invoices: monthly, quarterly or yearly",
      "Insights: money in, win rate, days to get paid, best customers",
    ],
  },
  {
    id: "team",
    name: "Team",
    priceCents: 3900,
    blurb: "For a crew that shares the work.",
    people: 15,
    documents: null,
    features: [
      "Up to 15 people",
      "Give leads to people, and see your own",
      "Results per person",
      "Activity log: who did what, and when",
    ],
  },
];

export function getPlan(id: PlanId): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

export function isPaid(id: PlanId): id is PaidPlanId {
  return id === "pro" || id === "team";
}

/** "€15" */
export function planPrice(plan: Plan): string {
  const euros = plan.priceCents / 100;
  return `€${Number.isInteger(euros) ? euros : euros.toFixed(2)}`;
}

/** Whether a business on `current` gets what `needed` includes. */
export function includes(current: PlanId, needed: PlanId): boolean {
  const rank: Record<PlanId, number> = { free: 0, pro: 1, team: 2 };
  return rank[current] >= rank[needed];
}
