import { z } from "zod";

export const INVOICE_STATUSES = ["draft", "sent", "paid", "void", "issued"] as const;

export const invoiceInput = z.object({
  title: z.string().trim().min(1, "What is this invoice for?").max(200),
  customerName: z.string().trim().min(1, "Who is this invoice for?").max(200),
  customerEmail: z
    .string()
    .trim()
    .max(254)
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .pipe(z.email("Enter a valid email address.").nullable()),
  customerAddress: z
    .string()
    .trim()
    .max(500, "Use at most 500 characters.")
    .transform((v) => (v === "" ? null : v)),
  notes: z
    .string()
    .trim()
    .max(5000, "Use at most 5000 characters.")
    .transform((v) => (v === "" ? null : v)),
  dueDate: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.iso.date("Pick a valid date.").nullable()),
});

export const invoiceStatusInput = z.enum(INVOICE_STATUSES);
