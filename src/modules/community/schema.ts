import { z } from "zod";

/** Empty input becomes null, anything else must pass `schema`. */
const optional = (schema: z.ZodType<string, string>) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(schema.nullable());

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

export const profileInput = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80, "Use at most 80 characters."),
  headline: z
    .string()
    .trim()
    .min(1, "Say in a line what you do.")
    .max(120, "Use at most 120 characters."),
  about: optional(z.string().max(2000, "Use at most 2000 characters.")),
  location: optional(z.string().max(80, "Use at most 80 characters.")),
  website: optional(
    z
      .string()
      .max(200, "Use at most 200 characters.")
      .regex(/^https:\/\/[^\s<>"]+$/, "Use a full link that starts with https://"),
  ),
  open_to_work: checkbox,
  accepts_messages: checkbox,
});

export type ProfileInput = z.infer<typeof profileInput>;

export const EDUCATION_STATUSES = {
  studying: "Studying",
  graduated: "Graduated",
  did_not_finish: "Didn't finish",
} as const;

export const WORK_STATUSES = {
  current: "Works here now",
  past: "Used to work here",
} as const;

const year = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .pipe(z.number().int("Use a year like 2021.").min(1940, "Use a year after 1940.").max(2100, "Use a year before 2100.").nullable());

export const credentialInput = z
  .object({
    kind: z.enum(["education", "work"]),
    place: z.string().trim().min(1, "Enter the school or company.").max(120, "Use at most 120 characters."),
    title: z.string().trim().min(1, "Enter what you studied or your role.").max(120, "Use at most 120 characters."),
    status: z.string(),
    start_year: year,
    end_year: year,
  })
  .superRefine((value, ctx) => {
    const allowed = value.kind === "education" ? Object.keys(EDUCATION_STATUSES) : Object.keys(WORK_STATUSES);
    if (!allowed.includes(value.status)) {
      ctx.addIssue({ code: "custom", path: ["status"], message: "Choose one." });
    }
    if (value.start_year !== null && value.end_year !== null && value.end_year < value.start_year) {
      ctx.addIssue({ code: "custom", path: ["end_year"], message: "The end year can't be before the start year." });
    }
  });

export type CredentialInput = z.infer<typeof credentialInput>;

export const postInput = z.object({
  body: z.string().trim().min(1, "Write something first.").max(2000, "Use at most 2000 characters."),
  organizationId: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
});

export const messageInput = z.object({
  to: z.uuid(),
  body: z.string().trim().min(1, "Write a message first.").max(2000, "Use at most 2000 characters."),
});

export const REPORT_REASONS = {
  spam: "Spam or selling",
  harassment: "Rude or harassing",
  fake: "Fake person or credentials",
  other: "Something else",
} as const;

export const reportInput = z.object({
  reason: z.enum(["spam", "harassment", "fake", "other"], "Choose a reason."),
  details: optional(z.string().max(500, "Use at most 500 characters.")),
});
