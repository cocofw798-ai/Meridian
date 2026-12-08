import { z } from "zod";

export const LEAD_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v));

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.email("Enter a valid email address.").max(254).nullable());

const optionalPhone = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .string()
      .max(40, "Use at most 40 characters.")
      .regex(/^[0-9+()./ -]+$/, "Use digits, spaces and + ( ) - . / only.")
      .nullable(),
  );

export const leadInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(200, "Use at most 200 characters."),
  email: optionalEmail,
  phone: optionalPhone,
  company: optionalText(200, "Use at most 200 characters."),
  message: optionalText(5000, "Use at most 5000 characters."),
});

/** Public form: same fields, plus at least one way to reply. */
export const inquiryInput = leadInput.refine((v) => v.email || v.phone, {
  message: "Leave an email address or a phone number so they can reply.",
  path: ["email"],
});

export const noteInput = z.object({
  body: z.string().trim().min(1, "Write something first.").max(5000, "Use at most 5000 characters."),
});

export const statusInput = z.enum(LEAD_STATUSES);
