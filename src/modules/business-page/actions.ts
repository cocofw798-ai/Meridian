"use server";

import { after } from "next/server";
import { notifyBusiness } from "@/modules/notifications/push";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { pickLocale, translateState } from "@/lib/i18n/public";
import { createClient } from "@/lib/supabase/server";
import { inquiryInput } from "@/modules/leads/schema";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .transform((v) => v || null);

const pageInput = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "Use 3 to 40 letters, numbers or hyphens, starting and ending with a letter or number.")
    .refine((v) => !v.includes("--"), "Use single hyphens only."),
  headline: optionalText(120, "The headline"),
  about: optionalText(2000, "About"),
  area: optionalText(120, "The area"),
});

/** Owner: create or update the public page. */
export async function saveBusinessPage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "slug", "headline", "about", "area"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = pageInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }
  const row = {
    slug: parsed.data.slug,
    headline: parsed.data.headline,
    about: parsed.data.about,
    service_area: parsed.data.area,
    published: formData.get("published") === "on",
    show_prices: formData.get("showPrices") === "on",
    show_contact: formData.get("showContact") === "on",
    // Only sent when the form showed the choice (the database has the column).
    ...(formData.has("directoryShown") ? { in_directory: formData.get("inDirectory") === "on" } : {}),
  };

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("business_pages")
    .select("organization_id")
    .eq("organization_id", orgId.data)
    .maybeSingle();
  if (readError) return errorState(friendlyDbError(readError), { values });
  const { data, error } = existing
    ? await supabase.from("business_pages").update(row).eq("organization_id", orgId.data).select("slug")
    : await supabase.from("business_pages").insert({ organization_id: orgId.data, ...row }).select("slug");
  if (error?.code === "23505") {
    return errorState("Please fix the highlighted fields.", { fieldErrors: { slug: ["That address is taken. Try another one."] }, values });
  }
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change the page.", { values });

  refresh();
  return { status: "success", message: row.published ? "Saved. Your page is live." : "Saved. Your page is not published yet." };
}

/** Owner: the review link customers get on a paid invoice and the page. */
export async function saveReviewLink(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "reviewLink"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const link = z
    .string()
    .trim()
    .max(500, "Use a shorter link.")
    .transform((v) => v || null)
    .refine((v) => v === null || /^https:\/\/[^\s<>"]+$/.test(v), "Paste a full link that starts with https://")
    .safeParse(values.reviewLink);
  if (!link.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: { reviewLink: link.error.issues.map((i) => i.message) }, values });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").update({ review_link: link.data }).eq("id", orgId.data).select("id");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change the review link.", { values });

  refresh();
  return { status: "success", message: link.data ? "Review link saved." : "Review link removed." };
}

const time = z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/, "Pick a time on the quarter hour.");

const bookingInput = z
  .object({
    slotMinutes: z.coerce.number().int().min(15).max(480).multipleOf(15, "Use whole quarters of an hour."),
    dayStart: time,
    dayEnd: time,
    noticeHours: z.coerce.number().int().min(0, "Use 0 or more hours.").max(336, "Use at most 336 hours (two weeks)."),
    daysAhead: z.coerce.number().int().min(1, "Use at least 1 day.").max(60, "Use at most 60 days."),
    note: optionalText(300, "The note"),
  })
  .refine((v) => v.dayEnd > v.dayStart, { message: "The day must end after it starts.", path: ["dayEnd"] });

/** Owner: when visitors can book a time. */
export async function saveBookingSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "slotMinutes", "dayStart", "dayEnd", "noticeHours", "daysAhead", "note"]);
  const orgId = z.uuid().safeParse(values.organizationId);
  if (!orgId.success) return errorState("Invalid organization.");
  const parsed = bookingInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }
  const weekdays = [...new Set(formData.getAll("weekday").map(Number))].filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);
  if (!weekdays.length) return errorState("Please fix the highlighted fields.", { fieldErrors: { weekday: ["Pick at least one day."] }, values });

  const row = {
    enabled: formData.get("enabled") === "on",
    slot_minutes: parsed.data.slotMinutes,
    weekdays,
    day_start: parsed.data.dayStart,
    day_end: parsed.data.dayEnd,
    notice_hours: parsed.data.noticeHours,
    days_ahead: parsed.data.daysAhead,
    note: parsed.data.note,
  };
  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("booking_settings")
    .select("organization_id")
    .eq("organization_id", orgId.data)
    .maybeSingle();
  if (readError) return errorState(friendlyDbError(readError), { values });
  const { data, error } = existing
    ? await supabase.from("booking_settings").update(row).eq("organization_id", orgId.data).select("enabled")
    : await supabase.from("booking_settings").insert({ organization_id: orgId.data, ...row }).select("enabled");
  if (error) return errorState(friendlyDbError(error), { values });
  if (!data?.length) return errorState("Only owners can change booking.", { values });

  refresh();
  return { status: "success", message: row.enabled ? "Saved. Visitors can book a time." : "Saved. Booking is off." };
}

/** Team: confirm or cancel a booking. */
export async function setBookingStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({ organizationId: z.uuid(), bookingId: z.uuid(), status: z.enum(["confirmed", "cancelled"]) })
    .safeParse(formValues(formData, ["organizationId", "bookingId", "status"]));
  if (!parsed.success) return errorState("Invalid request.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.bookingId)
    .eq("organization_id", parsed.data.organizationId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You can't change this booking.");
  refresh();
  return { status: "success", message: parsed.data.status === "confirmed" ? "Booking confirmed." : "Booking cancelled. The time is free again." };
}

/** Public, unauthenticated: book a free time on a business page. */
export async function bookTime(prev: ActionState, formData: FormData): Promise<ActionState> {
  return translateState(await book(prev, formData), pickLocale(null, formData.get("lang")));
}

async function book(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["slug", "startsAt", "name", "email", "phone", "message", "website"]);
  // Honeypot: real people never see or fill the "website" field.
  if (values.website) return { status: "success" };

  const slug = z.string().regex(/^[a-z0-9-]{3,40}$/).safeParse(values.slug);
  if (!slug.success) return errorState("Booking is not available.");
  const startsAt = z.iso.datetime({ offset: true }).safeParse(values.startsAt);
  if (!startsAt.success) return errorState("Pick a time first.", { values });

  const parsed = inquiryInput.safeParse({ ...values, company: "" });
  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("book_slot", {
    p_slug: slug.data,
    p_starts_at: startsAt.data,
    p_name: parsed.data.name,
    p_email: parsed.data.email ?? "",
    p_phone: parsed.data.phone ?? "",
    p_message: parsed.data.message ?? "",
  });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.startsWith("booking not available")) return errorState("Booking is not available.");
    if (msg.startsWith("that time is no longer free")) return errorState("That time was just taken. Please pick another.", { values });
    if (msg.startsWith("too many submissions")) return errorState("Lots of bookings right now. Please try again in an hour.", { values });
    console.error("[booking] failed", error.code);
    return errorState("We couldn't book that time. Please try again.", { values });
  }
  const who = parsed.data.name;
  after(() =>
    notifyBusiness("page", slug.data, ({ organizationId }) => ({
      title: "New booking",
      body: `${who} booked a visit. Open to see when.`,
      url: `/o/${organizationId}/bookings`,
      tag: "booking",
    })),
  );
  refresh();
  return { status: "success" };
}
