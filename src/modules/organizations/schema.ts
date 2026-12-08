import { z } from "zod";
import { CURRENCY_CODES, TIMEZONES } from "@/lib/locale-options";

export const organizationInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(120, "Use at most 120 characters."),
  currencyCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => CURRENCY_CODES.includes(v), "Choose a valid currency."),
  timezone: z
    .string()
    .trim()
    .refine((v) => TIMEZONES.includes(v), "Choose a valid timezone."),
});

export type OrganizationInput = z.infer<typeof organizationInput>;
