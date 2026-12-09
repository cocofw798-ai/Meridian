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
      },
      {
        description: "Wall and floor tiles",
        quantity: 18.5,
        unit_price_minor: 3900,
        tax_rate_bp: 2100,
        subtotal_minor: 72_150,
      },
      {
        description: "Walk-in shower set",
        quantity: 1,
        unit_price_minor: 64_900,
        tax_rate_bp: 2100,
        subtotal_minor: 64_900,
      },
      {
        description: "Waste removal",
        quantity: 1,
        unit_price_minor: 12_500,
        tax_rate_bp: 2100,
        subtotal_minor: 12_500,
      },
    ],
  };
}
