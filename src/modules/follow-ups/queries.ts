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
  /** A ready-to-send reminder with the document link. Null for questions. */
  reminder: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const QUOTE_WAIT_MS = 2 * DAY_MS;
/** After a reminder, leave the customer alone this long before asking again. */
const SNOOZE_MS = 3 * DAY_MS;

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
 * then invoices past their due date, then quotes sent 2+ days ago (or
 * already opened) without an answer. Oldest first within each group.
 * Anything reminded in the last three days waits.
 */
export async function listFollowUps(orgId: string): Promise<FollowUp[]> {
  const { organization } = await getOrganizationContext(orgId);
  const supabase = await createClient();
  const [questions, quotes, invoices] = await Promise.all([
    unansweredQuestions(supabase, orgId),
    supabase
      .from("quotes")
      .select("id, number, title, customer_name, total_minor, currency_code, sent_at, view_count, last_viewed_at, public_key, contact_id, lead_id")
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .order("sent_at", { ascending: true })
      .limit(20),
    supabase
      .from("invoices")
      .select("id, number, title, customer_name, total_minor, currency_code, due_date, view_count, last_viewed_at, public_key, contact_id")
      .eq("organization_id", orgId)
      .eq("status", "sent")
      .lt("due_date", todayIn(organization.timezone))
      .order("due_date", { ascending: true })
      .limit(20),
  ]);
  if (quotes.error || invoices.error) throw new Error("Could not load follow-ups");

  const now = Date.now();
  const asked = new Set(questions.map((f) => f.id));
  const waitingQuotes = quotes.data
    .filter((r) => !asked.has(r.id))
    .filter((r) => r.sent_at && (r.view_count > 0 || now - new Date(r.sent_at).getTime() >= QUOTE_WAIT_MS));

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
    .filter((r) => !snoozedQuotes.has(r.id))
    .map((r) => ({
      kind: "quote",
      id: r.id,
      number: r.number,
      title: r.title,
      customerName: r.customer_name,
      totalMinor: r.total_minor,
      currencyCode: r.currency_code,
      since: r.sent_at as string,
      viewCount: r.view_count,
      lastViewedAt: r.last_viewed_at,
      question: null,
      phone: (r.contact_id && phoneById.get(r.contact_id)) || (r.lead_id && phoneById.get(r.lead_id)) || null,
      reminder:
        `Hi ${firstName(r.customer_name)}, just checking in about the quote for "${r.title}". ` +
        `You can see it and accept it here: ${env.siteUrl}/q/${r.public_key}\n\n` +
        `Happy to answer any questions.\n${organization.name}`,
    }));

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
        phone: (r.contact_id && phoneById.get(r.contact_id)) || null,
        reminder:
          `Hi ${firstName(r.customer_name)}, a friendly reminder that invoice ${invoiceNumber(r.number)} ` +
          `for ${formatMoney(r.total_minor, r.currency_code)} was due on ${due}. ` +
          `You can see it here: ${env.siteUrl}/i/${r.public_key}\n\nThank you!\n${organization.name}`,
      };
    });

  return [...questions, ...i, ...q].slice(0, 8);
}
