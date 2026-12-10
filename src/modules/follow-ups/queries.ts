import "server-only";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { invoiceNumber, todayIn } from "@/modules/invoices/status";

export type FollowUp = {
  kind: "quote" | "invoice";
  id: string;
  number: number | null;
  title: string;
  customerName: string;
  totalMinor: number;
  currencyCode: string;
  /** When it was sent (quotes) or became due (invoices). */
  since: string;
  viewCount: number;
  lastViewedAt: string | null;
  /** The customer's latest message on the quote, when it still needs a reply. */
  question: string | null;
  /** The customer's phone, when a contact or lead has one. */
  phone: string | null;
  /** A ready-to-send reminder with the document link. Null for questions and expired quotes. */
  reminder: string | null;
  /** For quotes with a "valid until" date that is close or past. */
  expiry: { label: string; expired: boolean } | null;
  /** An accepted quote with no invoice yet: money ready to ask for. */
  toInvoice: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const QUOTE_WAIT_MS = 2 * DAY_MS;
/** After a reminder, leave the customer alone this long before asking again. */
const SNOOZE_MS = 3 * DAY_MS;
/** Quotes this close to their "valid until" date are worth a nudge right away. */
const EXPIRY_WARN_DAYS = 3;
/** Expired quotes stay on the list this long, asking to be renewed. */
const EXPIRED_SHOW_DAYS = 30;
/** Accepted quotes without an invoice are pointed out this long after the yes. */
const ACCEPTED_SHOW_DAYS = 60;

/** A YYYY-MM-DD date moved by whole days. */
function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function daysBetween(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T12:00:00Z`) - Date.parse(`${fromDate}T12:00:00Z`)) / DAY_MS);
}

function longDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** "today", "tomorrow", "Friday" or "12 Dec", for a date compared with today. */
function expiryLabel(date: string, days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days > 1 && days < 7) return new Date(`${date}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/**
 * Quotes whose latest message is from the customer, newest question first.
 * Tolerates the messages table not existing yet (migration not applied).
 */
async function unansweredQuestions(supabase: Supabase, orgId: string): Promise<FollowUp[]> {
  const { data, error } = await supabase
    .from("quote_messages")
    .select("quote_id, author, body, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error || !data) return [];

  const latest = new Map<string, { body: string; createdAt: string }>();
  const seen = new Set<string>();
  for (const m of data) {
    if (seen.has(m.quote_id)) continue;
    seen.add(m.quote_id);
    if (m.author === "customer") latest.set(m.quote_id, { body: m.body, createdAt: m.created_at });
  }
  if (latest.size === 0) return [];

  const { data: quotes, error: qError } = await supabase
    .from("quotes")
    .select("id, number, title, customer_name, total_minor, currency_code, view_count, last_viewed_at")
    .eq("organization_id", orgId)
    .in("status", ["sent", "accepted"])
    .in("id", [...latest.keys()].slice(0, 20));
  if (qError || !quotes) return [];

  return quotes
    .map((r) => {
      const m = latest.get(r.id)!;
      return {
        kind: "quote" as const,
        id: r.id,
        number: r.number,
        title: r.title,
        customerName: r.customer_name,
        totalMinor: r.total_minor,
        currencyCode: r.currency_code,
        since: m.createdAt,
        viewCount: r.view_count,
        lastViewedAt: r.last_viewed_at,
        question: m.body,
        phone: null,
        reminder: null,
        expiry: null,
        toInvoice: false,
      };
    })
    .sort((a, b) => b.since.localeCompare(a.since));
}

/**
 * Ids reminded recently. Tolerates the column not existing yet, in which case
 * nothing is snoozed.
 */
async function recentlyReminded(supabase: Supabase, table: "quotes" | "invoices", orgId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await supabase
    .from(table)
    .select("id, reminded_at")
    .eq("organization_id", orgId)
    .in("id", ids)
    .gt("reminded_at", new Date(Date.now() - SNOOZE_MS).toISOString());
  if (error || !data) return new Set();
  return new Set(data.map((r) => r.id));
}

/** Phone numbers of the contacts and leads given, by id. Missing ones are skipped. */
async function phones(supabase: Supabase, orgId: string, contactIds: string[], leadIds: string[]): Promise<Map<string, string>> {
  const [contacts, leads] = await Promise.all([
    contactIds.length
      ? supabase.from("contacts").select("id, phone").eq("organization_id", orgId).in("id", contactIds)
      : null,
    leadIds.length ? supabase.from("leads").select("id, phone").eq("organization_id", orgId).in("id", leadIds) : null,
  ]);
  const map = new Map<string, string>();
  for (const r of [...(contacts?.data ?? []), ...(leads?.data ?? [])]) {
    if (r.phone) map.set(r.id, r.phone);
  }
  return map;
}

/**
 * What needs the owner today: customer questions waiting on a reply first,
 * then invoices past their due date, then quotes: about to expire (or
 * expired in the last month) first, then sent 2+ days ago (or already
 * opened) without an answer. Oldest first within each group.
 * Anything reminded in the last three days waits.
 */
export async function listFollowUps(orgId: string): Promise<FollowUp[]> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const today = todayIn(organization.timezone);
  const quoteColumns =
    "id, number, title, customer_name, total_minor, currency_code, sent_at, valid_until, view_count, last_viewed_at, public_key, contact_id, lead_id";
  const [questions, oldestQuotes, expiringQuotes, invoices, accepted] = await Promise.all([
    unansweredQuestions(supabase, orgId),
    // Quotes that expired long ago are history, not today's work.
    supabase
      .from("quotes")
      .select(quoteColumns)
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .or(`valid_until.is.null,valid_until.gte.${shiftDate(today, -EXPIRED_SHOW_DAYS)}`)
      .order("sent_at", { ascending: true })
      .limit(20),
    // Fetched on their own so newer quotes about to expire are never crowded out by old ones.
    supabase
      .from("quotes")
      .select(quoteColumns)
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .gte("valid_until", today)
      .lte("valid_until", shiftDate(today, EXPIRY_WARN_DAYS))
      .order("valid_until", { ascending: true })
      .limit(20),
    supabase
      .from("invoices")
      .select("id, number, title, customer_name, total_minor, currency_code, due_date, view_count, last_viewed_at, public_key, contact_id")
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .lt("due_date", today)
      .order("due_date", { ascending: true })
      .limit(20),
    acceptedNotInvoiced(supabase, orgId),
  ]);
  if (oldestQuotes.error || expiringQuotes.error || invoices.error) throw new Error("Could not load follow-ups");

  const now = Date.now();
  const asked = new Set(questions.map((f) => f.id));
  const daysLeft = (r: { valid_until: string | null }) => (r.valid_until ? daysBetween(today, r.valid_until) : null);
  const seen = new Set<string>();
  const waitingQuotes = [...expiringQuotes.data, ...oldestQuotes.data]
    .filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return !asked.has(r.id);
    })
    .filter((r) => {
      const left = daysLeft(r);
      if (left !== null && left <= EXPIRY_WARN_DAYS) return true;
      return r.sent_at && (r.view_count > 0 || now - new Date(r.sent_at).getTime() >= QUOTE_WAIT_MS);
    })
    // Expiring soon first: those are the ones that slip away.
    .sort((a, b) => Number((daysLeft(b) ?? 99) <= EXPIRY_WARN_DAYS) - Number((daysLeft(a) ?? 99) <= EXPIRY_WARN_DAYS));

  const [snoozedQuotes, snoozedInvoices, phoneById] = await Promise.all([
    recentlyReminded(supabase, "quotes", orgId, waitingQuotes.map((r) => r.id)),
    recentlyReminded(supabase, "invoices", orgId, invoices.data.map((r) => r.id)),
    phones(
      supabase,
      orgId,
      [...waitingQuotes, ...invoices.data].flatMap((r) => (r.contact_id ? [r.contact_id] : [])),
      waitingQuotes.flatMap((r) => (r.lead_id ? [r.lead_id] : [])),
    ),
  ]);

  const q: FollowUp[] = waitingQuotes
    .filter((r) => {
      const left = daysLeft(r);
      // An expired quote still needs attention (a new date), whatever the snooze.
      return (left !== null && left < 0) || !snoozedQuotes.has(r.id);
    })
    .map((r) => {
      const left = daysLeft(r);
      const expired = left !== null && left < 0;
      const expiring = left !== null && left >= 0 && left <= EXPIRY_WARN_DAYS;
      const link = `${env.siteUrl}/q/${r.public_key}`;
      return {
        kind: "quote",
        id: r.id,
        number: r.number,
        title: r.title,
        customerName: r.customer_name,
        totalMinor: r.total_minor,
        currencyCode: r.currency_code,
        since: r.sent_at ?? new Date(now).toISOString(),
        viewCount: r.view_count,
        lastViewedAt: r.last_viewed_at,
        question: null,
        phone: (r.contact_id && phoneById.get(r.contact_id)) || (r.lead_id && phoneById.get(r.lead_id)) || null,
        reminder: expired
          ? null
          : expiring && r.valid_until
            ? `Hi ${firstName(r.customer_name)}, a quick reminder that the quote for "${r.title}" is valid until ${longDate(r.valid_until)}. ` +
              `You can see it and accept it here: ${link}\n\nHappy to answer any questions.\n${organization.name}`
            : `Hi ${firstName(r.customer_name)}, just checking in about the quote for "${r.title}". ` +
              `You can see it and accept it here: ${link}\n\nHappy to answer any questions.\n${organization.name}`,
        expiry: r.valid_until && (expired || expiring) ? { label: expiryLabel(r.valid_until, left ?? 0), expired } : null,
        toInvoice: false,
      };
    });

  const i: FollowUp[] = invoices.data
    .filter((r) => !snoozedInvoices.has(r.id))
    .map((r) => {
      const due = new Date(`${r.due_date}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "long", timeZone: "UTC" });
      return {
        kind: "invoice",
        id: r.id,
        number: r.number,
        title: r.title,
        customerName: r.customer_name,
        totalMinor: r.total_minor,
        currencyCode: r.currency_code,
        since: `${r.due_date}T12:00:00Z`,
        viewCount: r.view_count,
        lastViewedAt: r.last_viewed_at,
        question: null,
        expiry: null,
        toInvoice: false,
        phone: (r.contact_id && phoneById.get(r.contact_id)) || null,
        reminder:
          `Hi ${firstName(r.customer_name)}, a friendly reminder that invoice ${invoiceNumber(r.number)} ` +
          `for ${formatMoney(r.total_minor, r.currency_code)} was due on ${due}. ` +
          `You can see it here: ${env.siteUrl}/i/${r.public_key}\n\nThank you!\n${organization.name}`,
      };
    });

  // Questions first, then money ready to ask for, then late payments, then quotes.
  // A question on an accepted quote shows once, as the question.
  return [...questions, ...accepted.filter((f) => !asked.has(f.id)), ...i, ...q].slice(0, 8);
}

/** Quotes accepted in the last two months that nobody has invoiced yet, oldest yes first. */
async function acceptedNotInvoiced(supabase: Supabase, orgId: string): Promise<FollowUp[]> {
  const since = new Date(Date.now() - ACCEPTED_SHOW_DAYS * DAY_MS).toISOString();
  const { data: quotes, error } = await supabase
    .from("quotes")
    .select("id, number, title, customer_name, total_minor, currency_code, status_changed_at")
    .eq("organization_id", orgId)
    .eq("status", "accepted")
    .gte("status_changed_at", since)
    .order("status_changed_at", { ascending: true })
    .limit(20);
  if (error || !quotes.length) return [];
  const { data: invoiced, error: invoicedError } = await supabase
    .from("invoices")
    .select("quote_id")
    .eq("organization_id", orgId)
    .in("quote_id", quotes.map((q) => q.id));
  // Unsure which are invoiced: better to say nothing than to nag wrongly.
  if (invoicedError) return [];
  const done = new Set(invoiced.map((r) => r.quote_id));
  return quotes
    .filter((q) => !done.has(q.id))
    .map((q) => ({
      kind: "quote",
      id: q.id,
      number: q.number,
      title: q.title,
      customerName: q.customer_name,
      totalMinor: q.total_minor,
      currencyCode: q.currency_code,
      since: q.status_changed_at,
      viewCount: 0,
      lastViewedAt: null,
      question: null,
      phone: null,
      reminder: null,
      expiry: null,
      toInvoice: true,
    }));
}
