"use server";

import { cookies } from "next/headers";
import { APP_LANG_COOKIE, isAppLocale } from "@/lib/i18n/app-locale";

/** Saves the app's language on this device (a cookie for a year). */
export async function setAppLanguage(value: string): Promise<void> {
  if (!isAppLocale(value)) return;
  (await cookies()).set(APP_LANG_COOKIE, value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
