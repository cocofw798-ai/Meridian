import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204", "PGRST202"]);

export type PageSettings = {
  slug: string;
  published: boolean;
  headline: string | null;
  about: string | null;
  area: string | null;
  showPrices: boolean;
  showContact: boolean;
  /** Listed in the Community directory; null until the database is updated. */
  inDirectory: boolean | null;
};

export type BookingSettings = {
  enabled: boolean;
  slotMinutes: number;
  weekdays: number[];
  dayStart: string;
  dayEnd: string;
  noticeHours: number;
  daysAhead: number;
  note: string | null;
};

export const DEFAULT_BOOKING: BookingSettings = {
  enabled: false,
  slotMinutes: 60,
  weekdays: [1, 2, 3, 4, 5],
  dayStart: "09:00",
  dayEnd: "17:00",
  noticeHours: 24,
  daysAhead: 30,
  note: null,
};

/** The owner's view: page, review link and booking settings. `ready` is false until the migration has run. */
export async function getWebsiteSettings(orgId: string): Promise<{
  ready: boolean;
  page: PageSettings | null;
  reviewLink: string | null;
  booking: BookingSettings | null;
}> {
  const supabase = await createClient();
  const [page, org, booking] = await Promise.all([
    supabase
      .from("business_pages")
      .select("slug, published, headline, about, service_area, show_prices, show_contact")
      .eq("organization_id", orgId)
      .maybeSingle(),
    supabase.from("organizations").select("review_link").eq("id", orgId).maybeSingle(),
    supabase
      .from("booking_settings")
      .select("enabled, slot_minutes, weekdays, day_start, day_end, notice_hours, days_ahead, note")
      .eq("organization_id", orgId)
      .maybeSingle(),
  ]);
  if ([page.error, org.error, booking.error].some((e) => e && NOT_READY.has(e.code))) {
    return { ready: false, page: null, reviewLink: null, booking: null };
  }
  if (page.error || org.error || booking.error) throw new Error("Could not load your page settings");
  const p = page.data;
  const b = booking.data;
  // Listed in the Community directory? (null until that database update runs)
  let directory: boolean | null = null;
  if (p) {
    const d = await supabase.from("business_pages").select("in_directory").eq("organization_id", orgId).maybeSingle();
    directory = d.error ? null : (d.data?.in_directory ?? false);
  }
  return {
    ready: true,
    page: p
      ? {
          slug: p.slug,
          published: p.published,
          headline: p.headline,
          about: p.about,
          area: p.service_area,
          showPrices: p.show_prices,
          showContact: p.show_contact,
          inDirectory: directory,
        }
      : null,
    reviewLink: org.data?.review_link ?? null,
    booking: b
      ? {
          enabled: b.enabled,
          slotMinutes: b.slot_minutes,
          weekdays: b.weekdays,
          dayStart: b.day_start.slice(0, 5),
          dayEnd: b.day_end.slice(0, 5),
          noticeHours: b.notice_hours,
          daysAhead: b.days_ahead,
          note: b.note,
        }
      : null,
  };
}

const https = z.string().regex(/^https:\/\/[^\s<>"]+$/);

const publicPageSchema = z.object({
  slug: z.string(),
  published: z.boolean(),
  name: z.string(),
  headline: z.string().nullable(),
  about: z.string().nullable(),
  area: z.string().nullable(),
  logo: z.string().nullable().catch(null),
  brand_color: z.string().regex(/^#[0-9a-f]{6}$/).nullable().catch(null),
  currency_code: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  review_link: https.nullable().catch(null),
  inquiry_key: z.string().regex(/^[0-9a-f]{32}$/).nullable().catch(null),
  booking: z.boolean().catch(false),
  sent_with: z.boolean().catch(true),
  services: z
    .array(z.object({ name: z.string(), unit_price_minor: z.number(), tax_rate_bp: z.number() }))
    .catch([]),
});

export type PublicBusinessPage = z.infer<typeof publicPageSchema>;

export function isPageSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug) && !slug.includes("--");
}

/** A published business page (or the member's own unpublished one, as a preview). */
export async function getPublicBusinessPage(slug: string): Promise<PublicBusinessPage | null> {
  const s = slug.toLowerCase();
  if (!isPageSlug(s)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_business_page", { p_slug: s });
  if (error || !data) return null;
  const parsed = publicPageSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

const slotsSchema = z.object({
  slot_minutes: z.number(),
  note: z.string().nullable(),
  timezone: z.string(),
  slots: z.array(z.string()),
});

export type BookingSlots = { slotMinutes: number; note: string | null; timezone: string; slots: string[] };

/** Free times on a business page, or null when booking is off. */
export async function getBookingSlots(slug: string): Promise<BookingSlots | null> {
  const s = slug.toLowerCase();
  if (!isPageSlug(s)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_booking_slots", { p_slug: s });
  if (error || !data) return null;
  const parsed = slotsSchema.safeParse(data);
  if (!parsed.success) return null;
  return { slotMinutes: parsed.data.slot_minutes, note: parsed.data.note, timezone: parsed.data.timezone, slots: parsed.data.slots };
}

export type Booking = {
  id: string;
  leadId: string | null;
  startsAt: string;
  endsAt: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: "requested" | "confirmed" | "cancelled";
  createdAt: string;
};

/** Bookings from about a month back onwards, soonest first. */
export async function listBookings(orgId: string): Promise<{ ready: boolean; bookings: Booking[] }> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 31 * 86400000).toISOString();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, lead_id, starts_at, ends_at, name, email, phone, message, status, created_at")
    .eq("organization_id", orgId)
    .gte("starts_at", since)
    .order("starts_at")
    .limit(300);
  if (error && NOT_READY.has(error.code)) return { ready: false, bookings: [] };
  if (error) throw new Error("Could not load bookings");
  return {
    ready: true,
    bookings: data.map((b) => ({
      id: b.id,
      leadId: b.lead_id,
      startsAt: b.starts_at,
      endsAt: b.ends_at,
      name: b.name,
      email: b.email,
      phone: b.phone,
      message: b.message,
      status: b.status,
      createdAt: b.created_at,
    })),
  };
}

/** Upcoming bookings that still need a yes, for the badge. */
export async function countOpenBookings(orgId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("status", "requested")
    .gte("starts_at", new Date().toISOString());
  return error ? 0 : (count ?? 0);
}

/** Live bookings that start in [from, to), for the schedule. */
export async function listBookingsBetween(orgId: string, from: string, to: string): Promise<Booking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, lead_id, starts_at, ends_at, name, email, phone, message, status, created_at")
    .eq("organization_id", orgId)
    .neq("status", "cancelled")
    .gte("starts_at", from)
    .lt("starts_at", to)
    .order("starts_at")
    .limit(500);
  if (error) return [];
  return data.map((b) => ({
    id: b.id,
    leadId: b.lead_id,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    name: b.name,
    email: b.email,
    phone: b.phone,
    message: b.message,
    status: b.status,
    createdAt: b.created_at,
  }));
}

export type DirectoryEntry = { slug: string; name: string; headline: string | null; area: string | null; logo: string | null; booking: boolean };

/** Businesses listed in the Community directory. Null until the database is updated. */
export async function listDirectory(q: string): Promise<DirectoryEntry[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("business_directory", { p_query: q || undefined, p_limit: 24 });
  if (error) {
    if (NOT_READY.has(error.code)) return null;
    throw new Error("Could not load the directory");
  }
  return (data ?? []).map((d) => ({ slug: d.slug, name: d.name, headline: d.headline, area: d.area, logo: d.logo, booking: d.booking }));
}
