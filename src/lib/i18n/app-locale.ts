/** The language of the business app, chosen per device in Settings. */
export const APP_LANG_COOKIE = "meridian-lang";

export const APP_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "nl", label: "Nederlands" },
  { value: "de", label: "Deutsch" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
] as const;

export type AppLocale = (typeof APP_LANGUAGES)[number]["value"];

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && APP_LANGUAGES.some((l) => l.value === value);
}

export type AppDictionary = Record<string, string>;

/** A text in the chosen language, or as written when there's no translation. */
export function translate(dict: AppDictionary | null, text: string, vars?: Record<string, string | number>): string {
  const out = dict?.[text] ?? text;
  if (!vars) return out;
  return out.replace(/\{(\w+)\}/g, (whole, key: string) => (vars[key] !== undefined ? String(vars[key]) : whole));
}
