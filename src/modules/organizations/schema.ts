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

/** Business details as shown on public quotes and invoices. */
export const publicBusinessSchema = z.object({
  address: z.string().nullable(),
  tax_id: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
});

export type PublicBusiness = z.infer<typeof publicBusinessSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((v) => (v === "" ? null : v));

export const businessDetailsInput = z.object({
  businessAddress: optionalText(500),
  taxId: optionalText(50),
  contactPhone: optionalText(50),
  contactEmail: z
    .string()
    .trim()
    .max(254)
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .pipe(z.email("Enter a valid email address.").nullable()),
});
