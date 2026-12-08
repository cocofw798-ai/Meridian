import { z } from "zod";

const email = z.email("Enter a valid email address.").trim().toLowerCase().max(254);
// Supabase Auth (bcrypt) only uses the first 72 bytes of a password.
const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(72, "Use at most 72 characters.");

export const signUpInput = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  password,
});

export const signInInput = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(72),
});

export const resetRequestInput = z.object({ email });

export const newPasswordInput = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileInput = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(100),
});
