"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { translate, type AppDictionary, type AppLocale } from "@/lib/i18n/app-locale";

const LangContext = createContext<{ locale: AppLocale; dict: AppDictionary | null }>({ locale: "en", dict: null });

/** Hands the chosen language's texts to everything inside the app. */
export function LangProvider({ locale, dict, children }: { locale: AppLocale; dict: AppDictionary | null; children: ReactNode }) {
  return <LangContext.Provider value={{ locale, dict }}>{children}</LangContext.Provider>;
}

export function useAppLocale(): AppLocale {
  return useContext(LangContext).locale;
}

/** `t("Save")` gives "Opslaan" in Dutch; texts without a translation stay as written. */
export function useT() {
  const { dict } = useContext(LangContext);
  return useCallback((text: string, vars?: Record<string, string | number>) => translate(dict, text, vars), [dict]);
}

/** A text in the app's language: <T>Save</T>. */
export function T({ children, vars }: { children: string; vars?: Record<string, string | number> }) {
  const t = useT();
  return <>{t(children, vars)}</>;
}
