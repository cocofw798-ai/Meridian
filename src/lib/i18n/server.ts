import "server-only";
import { headers } from "next/headers";
import { pickLocale, type Locale } from "./public";

type SearchParams = Promise<Record<string, string | string[] | undefined>> | undefined;

/**
 * The language of the customer opening a quote, invoice or form: their
 * browser's language, or ?lang=nl (and so on) when the link names one.
 */
export async function customerLocale(searchParams: SearchParams): Promise<Locale> {
  const [h, sp] = await Promise.all([headers(), searchParams]);
  const lang = sp?.lang;
  return pickLocale(h.get("accept-language"), Array.isArray(lang) ? lang[0] : lang);
}
