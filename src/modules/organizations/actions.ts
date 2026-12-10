"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { LOGO_MAX_LENGTH, LOGO_PATTERN } from "@/lib/logo";
import { parseMoney } from "@/lib/money";
import { businessDetailsInput, organizationInput } from "./schema";

const FIELDS = ["name", "currencyCode", "timezone"];

export async function createOrganization(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, FIELDS);
  const parsed = organizationInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    });
  }

  const supabase = await createClient();
  const { data: orgId, error } = await supabase.rpc("create_organization", {
    p_name: parsed.data.name,
    p_currency_code: parsed.data.currencyCode,
    p_timezone: parsed.data.timezone,
  });

  if (error || !orgId) return errorState(friendlyDbError(error), { values });

  redirect(`/o/${orgId}`);
}

export async function updateOrganization(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, [...FIELDS, "organizationId"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  const parsed = organizationInput.safeParse(values);
  if (!orgId.success) return errorState("Invalid organization.");
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    });
  }

  const supabase = await createClient();
  // RLS allows this update only for owners; for anyone else zero rows change.
  const { data, error } = await supabase
    .from("organizations")
    .update({
      name: parsed.data.name,
      currency_code: parsed.data.currencyCode,
      timezone: parsed.data.timezone,
    })
    .eq("id", orgId.data)
    .select("id");

  if (error) return errorState(friendlyDbError(error), { values });
  if (!data || data.length === 0) return errorState("You don't have permission to do that.", { values });

  refresh();
  return { status: "success", message: "Settings saved." };
}

const paymentInput = z.object({
  paymentDetails: z
    .string()
    .trim()
    .max(1000, "Use at most 1000 characters.")
    .transform((v) => (v === "" ? null : v)),
  paymentTermsDays: z.coerce
    .number({ error: "Enter a number of days." })
    .int("Use whole days.")
    .min(0, "Use 0 to 365 days.")
    .max(365, "Use 0 to 365 days."),
});

export async function updatePaymentSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "paymentDetails", "paymentTermsDays"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = paymentInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }

  const supabase = await createClient();
  // RLS allows this update only for owners; for anyone else zero rows change.
  const { data, error } = await supabase
    .from("organizations")
    .update({ payment_details: parsed.data.paymentDetails, payment_terms_days: parsed.data.paymentTermsDays })
    .eq("id", orgId.data)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change payment details.", { values });

  refresh();
  return { status: "success", message: "Payment details saved." };
}

const brandingInput = z.object({
  brandColor: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => v || null)
    .refine((v) => v === null || /^#[0-9a-f]{6}$/.test(v), "Choose a colour."),
  paymentLink: z
    .string()
    .trim()
    .max(500, "Keep the link under 500 characters.")
    .transform((v) => v || null)
    .refine((v) => v === null || /^https:\/\/[^\s<>"]+$/.test(v), "Paste a full link that starts with https://"),
});

/** Pro: the colour on quotes and invoices, and the pay-online link on invoices. */
export async function updateBranding(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "brandColor", "paymentLink"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = brandingInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }

  const supabase = await createClient();
  // RLS allows this update only for owners; for anyone else zero rows change.
  const { data, error } = await supabase
    .from("organizations")
    .update({ brand_color: parsed.data.brandColor, payment_link: parsed.data.paymentLink })
    .eq("id", orgId.data)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change the brand.", { values });

  refresh();
  return { status: "success", message: "Brand saved." };
}

export async function updateBusinessDetails(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "businessAddress", "taxId", "contactPhone", "contactEmail"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = businessDetailsInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }

  const supabase = await createClient();
  // RLS allows this update only for owners; for anyone else zero rows change.
  const { data, error } = await supabase
    .from("organizations")
    .update({
      business_address: parsed.data.businessAddress,
      tax_id: parsed.data.taxId,
      contact_phone: parsed.data.contactPhone,
      contact_email: parsed.data.contactEmail,
    })
    .eq("id", orgId.data)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change business details.", { values });

  refresh();
  return { status: "success", message: "Business details saved." };
}

export async function setMonthlyGoal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "goal"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");

  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("currency_code").eq("id", orgId.data).maybeSingle();
  if (!org) return errorState("Invalid organization.");
  const raw = (values.goal ?? "").trim();
  const goal = raw === "" ? null : parseMoney(raw, org.currency_code);
  if (raw !== "" && (goal === null || goal <= 0)) {
    return errorState("Enter an amount, like 5000.", { fieldErrors: { goal: ["Enter an amount, like 5000."] }, values });
  }

  const { data, error } = await supabase.from("organizations").update({ monthly_goal_minor: goal }).eq("id", orgId.data).select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can set the goal.", { values });

  refresh();
  return { status: "success", message: goal === null ? "Goal removed." : "Goal saved." };
}

/** Saves the logo the browser has already resized, or removes it (empty value). */
export async function updateLogo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const orgId = z.uuid().safeParse(formData.get("organizationId"));
  if (!orgId.success) return errorState("Invalid organization.");
  const raw = String(formData.get("logo") ?? "");
  const logo = raw === "" ? null : raw;
  if (logo !== null && (logo.length > LOGO_MAX_LENGTH || !LOGO_PATTERN.test(logo))) {
    return errorState("That image could not be used. Try a PNG or JPG.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").update({ logo }).eq("id", orgId.data).select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("Only owners can change the logo.");

  refresh();
  return { status: "success", message: logo ? "Logo saved. It now shows on your quotes, invoices and form." : "Logo removed." };
}

const defaultsInput = z.object({
  quoteValidDays: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number({ error: "Enter a number of days." }).int("Use whole days.").min(1, "At least 1 day.").max(365, "At most 365 days.").nullable()),
  quoteDefaultNotes: z.string().trim().max(2000, "Use at most 2000 characters.").transform((v) => v || null),
  invoiceDefaultNotes: z.string().trim().max(2000, "Use at most 2000 characters.").transform((v) => v || null),
});

/** Standard texts and validity filled into every new quote and invoice. */
export async function updateDocumentDefaults(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "quoteValidDays", "quoteDefaultNotes", "invoiceDefaultNotes"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = defaultsInput.safeParse({
    quoteValidDays: values.quoteValidDays ?? "",
    quoteDefaultNotes: values.quoteDefaultNotes ?? "",
    invoiceDefaultNotes: values.invoiceDefaultNotes ?? "",
  });
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .update({
      quote_valid_days: parsed.data.quoteValidDays,
      quote_default_notes: parsed.data.quoteDefaultNotes,
      invoice_default_notes: parsed.data.invoiceDefaultNotes,
    })
    .eq("id", orgId.data)
    .select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change these.", { values });

  refresh();
  return { status: "success", message: "Saved. New quotes and invoices start with these." };
}
