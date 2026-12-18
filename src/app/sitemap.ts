import type { MetadataRoute } from "next";
import { TRADES } from "@/modules/tools/trades";
import { TEMPLATE_LOCALES, templatePath } from "@/modules/tools/trades-i18n";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/+$/, "");

/** The public pages search engines may list. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: Array<[string, number]> = [
    ["/", 1],
    ["/tools/invoice-maker", 0.9],
    ["/tools/quote-maker", 0.9],
    ["/tools/receipt-maker", 0.8],
    ["/templates", 0.8],
    ...TRADES.map((t): [string, number] => [`/templates/${t.slug}`, 0.7]),
    ...TEMPLATE_LOCALES.flatMap((l): Array<[string, number]> => [[templatePath(l), 0.7], ...TRADES.map((t): [string, number] => [templatePath(l, t.slug), 0.6])]),
    ["/start", 0.7],
    ["/demo", 0.6],
    ["/demo/pipeline", 0.5],
    ["/demo/schedule", 0.5],
    ["/demo/quotes", 0.4],
    ["/demo/invoices", 0.4],
    ["/demo/customers", 0.4],
    ["/demo/customer", 0.4],
    ["/demo/bookings", 0.4],
    ["/demo/expenses", 0.4],
    ["/demo/jobs", 0.4],
    ["/demo/quote", 0.4],
    ["/demo/invoice", 0.4],
    ["/register", 0.5],
    ["/terms", 0.2],
    ["/privacy", 0.2],
  ];
  return pages.map(([path, priority]) => ({ url: `${SITE_URL}${path}`, priority }));
}
