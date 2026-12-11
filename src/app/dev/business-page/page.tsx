import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicBusinessPageView } from "@/components/business-page/public-business-page";
import { PublicShell } from "@/components/documents/public-shell";
import { pickLocale } from "@/lib/i18n/public";

/** Free hourly times for the next two weeks, weekdays 9 to 5, in Amsterdam (UTC+1 in winter). */
function demoSlots(): string[] {
  const out: string[] = [];
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  for (let d = 1; d <= 14; d++) {
    const day = new Date(start.getTime() + d * 86400000);
    if (day.getUTCDay() === 0 || day.getUTCDay() === 6) continue;
    for (let h = 8; h < 16; h++) if ((d + h) % 4 !== 0) out.push(new Date(day.getTime() + h * 3600000).toISOString());
  }
  return out;
}

async function Preview({ searchParams }: { searchParams: Promise<{ lang?: string; empty?: string }> }) {
  await connection();
  const sp = await searchParams;
  const locale = pickLocale(null, sp.lang);
  const empty = sp.empty === "1";
  return (
    <PublicBusinessPageView
      locale={locale}
      page={{
        slug: "bakker-installatie",
        published: true,
        name: "Bakker Installatie",
        headline: empty ? null : "Plumbing and heating, fixed fast",
        about: empty ? null : "Family business since 1998. We fix leaks, fit boilers and redo bathrooms. Clear prices, tidy work, and we answer the phone.",
        area: empty ? null : "Utrecht and 30 km around",
        logo: null,
        brand_color: "#0f766e",
        currency_code: "EUR",
        phone: "+31 6 1234 5678",
        email: empty ? null : "hello@bakker.example",
        address: empty ? null : "Oudegracht 12\n3511 AB Utrecht",
        review_link: empty ? null : "https://example.com/review",
        inquiry_key: empty ? null : "0123456789abcdef0123456789abcdef",
        booking: !empty,
        sent_with: true,
        services: empty
          ? []
          : [
              { name: "Boiler service", unit_price_minor: 9500, tax_rate_bp: 2100 },
              { name: "Call-out, first hour", unit_price_minor: 6500, tax_rate_bp: 2100 },
              { name: "Leak repair (from)", unit_price_minor: 12000, tax_rate_bp: 2100 },
            ],
      }}
      booking={empty ? null : { slotMinutes: 60, note: "I'll call you to confirm.", timezone: "Europe/Amsterdam", slots: demoSlots() }}
    />
  );
}

/** Local design preview of a business page. Never available in production. */
export default function BusinessPagePreview(props: { searchParams: Promise<{ lang?: string; empty?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PublicShell>
      <Suspense>
        <Preview searchParams={props.searchParams} />
      </Suspense>
    </PublicShell>
  );
}
