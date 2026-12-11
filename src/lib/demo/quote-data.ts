import type { PublicQuote } from "@/modules/quotes/queries";

export const DEMO_QUOTE_KEY = "0123456789abcdef0123456789abcdef";

/** An example quote for the public demo and local previews. Dates follow today. */
export function demoQuote(now = Date.now()): PublicQuote {
  const sentAt = new Date(now - 3 * 86_400_000).toISOString();
  const validUntil = new Date(now + 30 * 86_400_000).toISOString().slice(0, 10);
  const askedAt = new Date(now - 26 * 3_600_000).toISOString();
  const answeredAt = new Date(now - 25 * 3_600_000).toISOString();
  return {
    organization_name: "Koster Tiling",
    business: {
      address: "Main Street 1\n1011 AB Amsterdam",
      tax_id: "NL123456789B01",
      phone: "+31 6 1234 5678",
      email: "hello@kostertiling.nl",
    },
    number: 42,
    title: "Bathroom renovation",
    customer_name: "Lisa de Vries",
    notes:
      "Price includes removing the old tiles and cleaning up afterwards. We can start within two weeks of your yes.",
    valid_until: validUntil,
    currency_code: "EUR",
    status: "sent",
    subtotal_minor: 400_826,
    tax_minor: 84_174,
    total_minor: 485_000,
    sent_at: sentAt,
    accepted_name: null,
    decline_reason: null,
    package_names: null,
    recommended_package: null,
    chosen_package: null,
    chosen_extras: [],
    messages: [
      { author: "customer", body: "Could you use matte tiles instead of gloss? Same price?", created_at: askedAt },
      { author: "business", body: "Yes, matte is the same price. I've noted it for the job.", created_at: answeredAt },
    ],
    responded_at: null,
    expired: false,
    items: [
      {
        description: "Labour (hours)",
        quantity: 24,
        unit_price_minor: 4500,
        tax_rate_bp: 2100,
        subtotal_minor: 108_000,
        tax_minor: null,
        package: null,
        optional: false,
      },
      {
        description: "Wall and floor tiles",
        quantity: 18.5,
        unit_price_minor: 3900,
        tax_rate_bp: 2100,
        subtotal_minor: 72_150,
        tax_minor: null,
        package: null,
        optional: false,
      },
      {
        description: "Walk-in shower set",
        quantity: 1,
        unit_price_minor: 64_900,
        tax_rate_bp: 2100,
        subtotal_minor: 64_900,
        tax_minor: null,
        package: null,
        optional: false,
      },
      {
        description: "Waste removal",
        quantity: 1,
        unit_price_minor: 12_500,
        tax_rate_bp: 2100,
        subtotal_minor: 12_500,
        tax_minor: null,
        package: null,
        optional: false,
      },
    ],
  };
}

/** The example quote with three options and two extras, for local previews. */
export function demoQuoteWithOptions(now = Date.now()): PublicQuote {
  const q = demoQuote(now);
  const line = (id: number, description: string, quantity: number, unit: number, pkg: number | null, optional = false) => ({
    id: `00000000-0000-4000-8000-0000000001${String(id).padStart(2, "0")}`,
    description,
    quantity,
    unit_price_minor: unit,
    tax_rate_bp: 2100,
    subtotal_minor: Math.round(quantity * unit),
    tax_minor: Math.round(Math.round(quantity * unit) * 0.21),
    package: pkg,
    optional,
  });
  const items = [
    line(1, "Labour (hours)", 24, 4500, null),
    line(2, "Waste removal", 1, 12_500, null),
    line(3, "Standard wall and floor tiles", 18.5, 2900, 1),
    line(4, "Matte porcelain tiles", 18.5, 3900, 2),
    line(5, "Walk-in shower set", 1, 64_900, 2),
    line(6, "Large-format natural stone", 18.5, 7400, 3),
    line(7, "Walk-in shower with rain head", 1, 98_000, 3),
    line(8, "Underfloor heating", 1, 85_000, null, true),
    line(9, "Heated towel rail", 1, 21_500, null, true),
  ];
  const counted = items.filter((i) => !i.optional && (i.package === null || i.package === 2));
  const subtotal = counted.reduce((s, i) => s + i.subtotal_minor, 0);
  const tax = counted.reduce((s, i) => s + i.tax_minor, 0);
  return {
    ...q,
    package_names: ["Essential", "Comfort", "Premium"],
    recommended_package: 2,
    items,
    subtotal_minor: subtotal,
    tax_minor: tax,
    total_minor: subtotal + tax,
    messages: [],
  };
}
