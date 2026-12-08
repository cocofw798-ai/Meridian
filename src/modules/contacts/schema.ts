import { z } from "zod";

const optional = (schema: z.ZodType<string, string>) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(schema.nullable());

export const contactInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(200, "Use at most 200 characters."),
  email: optional(z.email("Enter a valid email address.").max(254)),
  phone: optional(
    z
      .string()
      .max(40, "Use at most 40 characters.")
      .regex(/^[0-9+()./ -]+$/, "Use digits, spaces and + ( ) - . / only."),
  ),
});

export type ContactInput = z.infer<typeof contactInput>;
