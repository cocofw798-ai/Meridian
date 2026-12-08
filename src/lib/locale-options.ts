/** Currency and timezone choices, taken from the runtime's ICU data. */
export const CURRENCY_CODES: string[] = Intl.supportedValuesOf("currency");

export const TIMEZONES: string[] = Array.from(new Set(["UTC", ...Intl.supportedValuesOf("timeZone")]));
