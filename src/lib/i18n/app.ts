import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { APP_TEXTS } from "./app-texts";
import { APP_LANG_COOKIE, isAppLocale, translate, type AppDictionary, type AppLocale } from "./app-locale";

const COLUMN: Record<Exclude<AppLocale, "en">, 1 | 2 | 3 | 4> = { nl: 1, de: 2, fr: 3, es: 4 };
const built = new Map<AppLocale, AppDictionary>();

/** Every app text in one language; null for English, which needs none. */
export function appDictionary(locale: AppLocale): AppDictionary | null {
  if (locale === "en") return null;
  let dict = built.get(locale);
  if (!dict) {
    const col = COLUMN[locale];
    dict = Object.fromEntries(APP_TEXTS.map((row) => [row[0], row[col]]));
    built.set(locale, dict);
  }
  return dict;
}

/** The language this device picked in Settings (English until then). */
export const getAppLocale = cache(async (): Promise<AppLocale> => {
  const value = (await cookies()).get(APP_LANG_COOKIE)?.value;
  return isAppLocale(value) ? value : "en";
});

/** Translator for server components. */
export async function getAppT() {
  const dict = appDictionary(await getAppLocale());
  return (text: string, vars?: Record<string, string | number>) => translate(dict, text, vars);
}
