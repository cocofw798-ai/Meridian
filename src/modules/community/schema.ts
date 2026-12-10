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

/**
 * Degrees offered in the education form. `title` turns the degree and the
 * field of study into the line shown on the profile: "BSc Mechanical Engineering".
 */
export const DEGREES: Array<{ value: string; label: string; title: (field: string) => string }> = [
  { value: "", label: "No degree / not listed", title: (f) => f },
  { value: "high_school", label: "High school", title: (f) => (f ? `High school, ${f}` : "High school") },
  { value: "vocational", label: "Vocational or trade qualification", title: (f) => (f ? `${f} (vocational)` : "Vocational qualification") },
  { value: "apprenticeship", label: "Apprenticeship", title: (f) => (f ? `${f} apprenticeship` : "Apprenticeship") },
  { value: "certificate", label: "Certificate or course", title: (f) => (f ? `Certificate in ${f}` : "Certificate") },
  { value: "diploma", label: "Diploma", title: (f) => (f ? `Diploma in ${f}` : "Diploma") },
  { value: "associate", label: "Associate degree", title: (f) => (f ? `Associate degree in ${f}` : "Associate degree") },
  ...(
    [
      ["ba", "Bachelor of Arts (BA)", "BA"],
      ["bsc", "Bachelor of Science (BSc)", "BSc"],
      ["beng", "Bachelor of Engineering (BEng)", "BEng"],
      ["bba", "Bachelor of Business (BBA)", "BBA"],
      ["llb", "Bachelor of Laws (LLB)", "LLB"],
      ["ma", "Master of Arts (MA)", "MA"],
      ["msc", "Master of Science (MSc)", "MSc"],
      ["meng", "Master of Engineering (MEng)", "MEng"],
      ["mba", "Master of Business (MBA)", "MBA"],
      ["llm", "Master of Laws (LLM)", "LLM"],
      ["phd", "Doctorate (PhD)", "PhD"],
      ["md", "Doctor of Medicine (MD)", "MD"],
    ] as const
  ).map(([value, label, short]) => ({ value, label, title: (f: string) => (f ? `${short} ${f}` : short) })),
];

const text = (max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim())
    .pipe(z.string().max(max, message));

export const credentialInput = z
  .object({
    kind: z.enum(["education", "work"]),
    place: z.string().trim().min(1, "Enter the school or company.").max(120, "Use at most 120 characters."),
    /** Work: the role. */
    title: text(120, "Use at most 120 characters."),
    /** Education: the degree and what was studied. */
    degree: text(20, "Choose one."),
    field: text(90, "Use at most 90 characters."),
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
    if (value.kind === "work" && !value.title) {
      ctx.addIssue({ code: "custom", path: ["title"], message: "Enter your role." });
    }
    if (value.kind === "education") {
      if (!DEGREES.some((d) => d.value === value.degree)) {
        ctx.addIssue({ code: "custom", path: ["degree"], message: "Choose one." });
      } else if (!value.degree && !value.field) {
        ctx.addIssue({ code: "custom", path: ["field"], message: "Enter what you studied, or choose a degree." });
      }
    }
  })
  .transform(({ degree, field, title, ...rest }) => ({
    ...rest,
    title: rest.kind === "education" ? (DEGREES.find((d) => d.value === degree) ?? DEGREES[0]).title(field) : title,
  }));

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
