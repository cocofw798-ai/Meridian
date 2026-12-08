import { z } from "zod";

export const QUOTE_STATUSES = ["draft", "sent", "accepted", "declined"] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((v) => (v === "" ? null : v));

export const quoteInput = z.object({
  title: z.string().trim().min(1, "Give the quote a title, like “Kitchen renovation”.").max(200),
  customerName: z.string().trim().min(1, "Who is this quote for?").max(200),
  customerEmail: z
    .string()
    .trim()
    .max(254)
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .pipe(z.email("Enter a valid email address.").nullable()),
  notes: optionalText(5000),
  validUntil: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.iso.date("Pick a valid date.").nullable()),
});

export const itemText = z.object({
  description: z.string().trim().min(1, "Describe the work or item.").max(500),
  quantity: z.string().trim().max(20),
  unitPrice: z.string().trim().min(1, "Enter a price.").max(30),
  taxRate: z.string().trim().max(10),
});

export const statusInput = z.enum(QUOTE_STATUSES);
