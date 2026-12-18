import type { Booking } from "./queries";

export type BookingDay = { key: string; startsAt: string; items: Booking[] };

export type BookingsOverview = {
  /** Booked but not confirmed yet, still to come: answer these first. */
  requests: Booking[];
  /** Confirmed and still to come, grouped by day, soonest first. */
  days: BookingDay[];
  /** Finished or cancelled, newest first. */
  past: Booking[];
  /** The next confirmed booking, if any. */
  next: Booking | null;
  todayCount: number;
  weekCount: number;
};

export function dayKey(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** Sorts bookings into what to answer, what's coming and what's done. Input: soonest first. */
export function buildBookingsOverview(bookings: Booking[], now: number, timeZone: string): BookingsOverview {
  const today = dayKey(new Date(now).toISOString(), timeZone);
  const weekEnd = now + 7 * 86_400_000;
  const upcoming = bookings.filter((b) => Date.parse(b.endsAt) >= now && b.status !== "cancelled");
  const requests = upcoming.filter((b) => b.status === "requested");
  const confirmed = upcoming.filter((b) => b.status === "confirmed");
  const past = bookings.filter((b) => Date.parse(b.endsAt) < now || b.status === "cancelled").reverse();

  const days: BookingDay[] = [];
  for (const b of confirmed) {
    const key = dayKey(b.startsAt, timeZone);
    const last = days.at(-1);
    if (last?.key === key) last.items.push(b);
    else days.push({ key, startsAt: b.startsAt, items: [b] });
  }

  return {
    requests,
    days,
    past,
    next: confirmed[0] ?? null,
    todayCount: upcoming.filter((b) => dayKey(b.startsAt, timeZone) === today).length,
    weekCount: upcoming.filter((b) => Date.parse(b.startsAt) <= weekEnd).length,
  };
}

/** "in 25 min", "in 3 h", "now" or null when it's more than a day away. */
export function startsIn(iso: string, now: number): { minutes: number } | null {
  const m = Math.round((Date.parse(iso) - now) / 60_000);
  return m <= 24 * 60 ? { minutes: m } : null;
}
