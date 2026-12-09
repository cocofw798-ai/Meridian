import { notFound } from "next/navigation";
import { PublicShell } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";

/** Local design preview of the customer's quote page with made-up data. Never available in production. */
export default function QuotePreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PublicShell>
      <PublicQuoteView
        publicKey="0123456789abcdef0123456789abcdef"
        q={{
          organization_name: "Koster Tiling",
          business: { address: "Main Street 1\n1011 AB Amsterdam", tax_id: "NL123456789B01", phone: "+31 6 1234 5678", email: "hello@kostertiling.nl" },
          number: 42,
          title: "Bathroom renovation",
          customer_name: "Lisa de Vries",
          notes: "Price includes removing the old tiles and cleaning up afterwards. We can start the week of 11 January.",
          valid_until: "2027-01-08",
          currency_code: "EUR",
          status: "sent",
          subtotal_minor: 400_826,
          tax_minor: 84_174,
          total_minor: 485_000,
          sent_at: "2026-12-06T10:00:00Z",
          responded_at: null,
          expired: false,
          items: [
            { description: "Labour (hours)", quantity: 24, unit_price_minor: 4500, tax_rate_bp: 2100, subtotal_minor: 108_000 },
            { description: "Wall and floor tiles", quantity: 18.5, unit_price_minor: 3900, tax_rate_bp: 2100, subtotal_minor: 72_150 },
            { description: "Walk-in shower set", quantity: 1, unit_price_minor: 64_900, tax_rate_bp: 2100, subtotal_minor: 64_900 },
            { description: "Waste removal", quantity: 1, unit_price_minor: 12_500, tax_rate_bp: 2100, subtotal_minor: 12_500 },
          ],
        }}
      />
    </PublicShell>
  );
}
