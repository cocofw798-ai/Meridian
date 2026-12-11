import "server-only";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { ROLE_LABELS } from "@/lib/permissions";
import type { OrgRole } from "@/lib/types";
import { invoiceNumber } from "@/modules/invoices/status";
import { STATUS_META as LEAD_STATUS_META } from "@/modules/leads/status";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { quoteNumber } from "@/modules/quotes/status";

export type ActivityEntry = {
  id: string;
  at: string;
  /** Who did it: a teammate's name, "A customer", or null for the system. */
  who: string;
  /** Whether a customer (not a teammate) did it. */
  byCustomer: boolean;
  /** The rest of the sentence, after the name. */
  what: string;
  /** The page of the thing it was about, while it still exists. */
  href: string | null;
};

const PAGE = 60;

const FIELD_LABELS: Record<string, string> = {
  name: "name",
  currency_code: "currency",
  timezone: "time zone",
  payment_details: "payment details",
  payment_terms_days: "payment terms",
  business_address: "address",
  tax_id: "VAT number",
  contact_phone: "phone",
  contact_email: "email",
  monthly_goal_minor: "monthly goal",
  logo: "logo",
  quote_default_notes: "standard quote note",
  invoice_default_notes: "standard invoice note",
  quote_valid_days: "quote validity",
  brand_color: "brand colour",
  payment_link: "pay-online link",
};

type Row = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

const str = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" ? v : null);

/**
 * What happened in the organization, newest first, written as sentences.
 * Owners and admins only (row-level security); others get an empty list.
 * The log stores no customer details, so names are looked up live and
 * things that were deleted since are described without one.
 */
/**
 * The "show older" cursor: the time and id of the last entry shown. Many
 * entries can share a time (one action that changes several things), so
 * the id breaks ties and none are skipped between pages.
 */
export function parseActivityCursor(value: unknown): { at: string; id: string } | null {
  if (typeof value !== "string") return null;
  const cut = value.lastIndexOf("_");
  const at = value.slice(0, cut);
  const id = value.slice(cut + 1);
  if (cut < 1 || Number.isNaN(Date.parse(at)) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return null;
  return { at, id };
}

export async function listActivity(orgId: string, before?: { at: string; id: string } | null): Promise<{ entries: ActivityEntry[]; more: string | null }> {
  await getOrganizationContext(orgId);
  const supabase = await createClient();
  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, action, entity_type, entity_id, metadata, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE + 1);
  if (before) query = query.or(`created_at.lt."${before.at}",and(created_at.eq."${before.at}",id.lt.${before.id})`);
  const { data, error } = await query;
  if (error) throw new Error("Could not load activity");
  const rows = (data as Row[]).slice(0, PAGE);
  const last = rows[rows.length - 1];
  const more = data.length > PAGE && last ? `${last.created_at}_${last.id}` : null;

  const idsOf = (type: string) => [...new Set(rows.filter((r) => r.entity_type === type && r.entity_id).map((r) => r.entity_id as string))];
  const [members, quotes, invoices, leads, contacts, expenses] = await Promise.all([
    listMembers(orgId),
    idsOf("quote").length ? supabase.from("quotes").select("id, number, title").eq("organization_id", orgId).in("id", idsOf("quote")) : null,
    idsOf("invoice").length ? supabase.from("invoices").select("id, number, title").eq("organization_id", orgId).in("id", idsOf("invoice")) : null,
    idsOf("lead").length ? supabase.from("leads").select("id, name").eq("organization_id", orgId).in("id", idsOf("lead")) : null,
    idsOf("contact").length ? supabase.from("contacts").select("id, name").eq("organization_id", orgId).in("id", idsOf("contact")) : null,
    idsOf("expense").length ? supabase.from("expenses").select("id").eq("organization_id", orgId).in("id", idsOf("expense")) : null,
  ]);
  const people = new Map(members.map((m) => [m.userId, m.displayName || m.email.split("@")[0]]));
  const quoteById = new Map((quotes?.data ?? []).map((q) => [q.id, q]));
  const invoiceById = new Map((invoices?.data ?? []).map((i) => [i.id, i]));
  const leadById = new Map((leads?.data ?? []).map((l) => [l.id, l]));
  const contactById = new Map((contacts?.data ?? []).map((c) => [c.id, c]));
  const expenseIds = new Set((expenses?.data ?? []).map((e) => e.id));

  const entries = rows.map((r): ActivityEntry => {
    const m = r.metadata ?? {};
    const actor = r.actor_id ? (people.get(r.actor_id) ?? "A former teammate") : null;
    const base = { id: r.id, at: r.created_at };
    const by = (what: string, href: string | null = null, customer = false): ActivityEntry => ({
      ...base,
      who: customer ? "A customer" : (actor ?? "Meridian"),
      byCustomer: customer,
      what,
      href,
    });

    const [type, verb] = r.action.split(".");
    if (type === "quote") {
      const q = r.entity_id ? quoteById.get(r.entity_id) : undefined;
      const n = q?.number ?? num(m.number);
      const label = n ? quoteNumber(n) : "a quote";
      const named = q ? `${label} (${q.title})` : label;
      const href = q ? `/o/${orgId}/quotes/${q.id}` : null;
      switch (verb) {
        case "created":
          return by(`created quote ${named}`, href);
        case "updated":
          return by(`edited ${named}`, href);
        case "deleted":
          return by(`deleted ${label}`);
        case "reminded":
          return by(`reminded the customer about ${named}`, href);
        case "message_added":
          return m.author === "customer" ? by(`asked a question on ${named}`, href, true) : by(`replied to the customer on ${named}`, href);
        case "status_changed": {
          const to = str(m.to);
          const customer = !r.actor_id && (to === "accepted" || to === "declined");
          if (to === "sent") return by(`sent ${named}`, href);
          if (to === "accepted") return by(customer ? `accepted ${named}` : `marked ${named} as accepted`, href, customer);
          if (to === "declined") return by(customer ? `declined ${named}` : `marked ${named} as declined`, href, customer);
          return by(`moved ${named} back to draft`, href);
        }
      }
    }
    if (type === "invoice") {
      const inv = r.entity_id ? invoiceById.get(r.entity_id) : undefined;
      const n = inv?.number ?? num(m.number);
      const label = n ? invoiceNumber(n) : "a draft invoice";
      const named = inv ? `${label} (${inv.title})` : label;
      const href = inv ? `/o/${orgId}/invoices/${inv.id}` : null;
      switch (verb) {
        case "created":
          return by(`created ${inv ? `an invoice (${inv.title})` : "an invoice"}`, href);
        case "updated":
          return by(`edited ${named}`, href);
        case "deleted":
          return by(`deleted ${label}`);
        case "repeated":
          return { ...base, who: "Repeat invoice", byCustomer: false, what: `prepared ${named} as a draft`, href };
        case "reminded":
          return by(`reminded the customer about ${named}`, href);
        case "payment_recorded":
        case "payment_removed": {
          const amount = num(m.amount_minor);
          const cur = str(m.currency);
          const money = amount !== null && cur ? `${formatMoney(amount, cur)} ` : "";
          return verb === "payment_recorded"
            ? by(`recorded a ${money}payment on ${named}`, href)
            : by(`removed a ${money}payment from ${named}`, href);
        }
        case "status_changed": {
          const to = str(m.to);
          if (to === "sent" && str(m.from) === "paid") return by(`marked ${named} as unpaid`, href);
          if (to === "sent") return by(`sent ${named}`, href);
          if (to === "issued") return by(`issued credit note ${named}`, href);
          if (to === "paid") return by(`marked ${named} as paid`, href);
          if (to === "void") return by(`voided ${named}`, href);
          return by(`moved ${named} back to draft`, href);
        }
      }
    }
    if (type === "lead") {
      const l = r.entity_id ? leadById.get(r.entity_id) : undefined;
      const name = l?.name ?? "an inquiry";
      const href = l ? `/o/${orgId}/leads/${l.id}` : null;
      switch (verb) {
        case "created":
          return m.source === "form" && !r.actor_id
            ? { ...base, who: l?.name ?? "Someone", byCustomer: true, what: "sent an inquiry through your form", href }
            : by(`added ${l ? `lead ${l.name}` : "a lead"}`, href);
        case "updated":
          return by(`edited ${name}`, href);
        case "deleted":
          return by("deleted an inquiry");
        case "assigned":
          return by(`gave ${name} to ${str(m.to) === r.actor_id ? "themselves" : "a teammate"}`, href);
        case "status_changed": {
          const to = str(m.to) as keyof typeof LEAD_STATUS_META | null;
          return by(`moved ${name} to ${to && LEAD_STATUS_META[to] ? LEAD_STATUS_META[to].label : "a new stage"}`, href);
        }
      }
    }
    if (type === "contact") {
      const c = r.entity_id ? contactById.get(r.entity_id) : undefined;
      const href = c ? `/o/${orgId}/customers/${c.id}` : null;
      if (verb === "created") return by(`added customer ${c?.name ?? ""}`.trim(), href);
      if (verb === "updated") return by(`edited customer ${c?.name ?? ""}`.trim(), href);
      if (verb === "deleted") return by("deleted a customer");
    }
    if (type === "expense") {
      const amount = num(m.amount_minor);
      const currency = str(m.currency);
      const money = amount !== null && currency ? `${formatMoney(amount, currency)} ` : "";
      const supplier = str(m.supplier);
      const what = `${money ? `a ${money}` : "an "}expense${supplier ? ` at ${supplier}` : ""}`;
      if (verb === "created") return by(`added ${what}`, r.entity_id && expenseIds.has(r.entity_id) ? `/o/${orgId}/expenses/${r.entity_id}` : null);
      if (verb === "deleted") return by(`deleted ${what}`);
    }
    const role = (v: unknown) => ROLE_LABELS[v as OrgRole]?.toLowerCase() ?? "teammate";
    switch (r.action) {
      case "organization.created":
        return by("created the organization");
      case "organization.updated": {
        const fields = Array.isArray(m.fields) ? m.fields.map((f) => FIELD_LABELS[String(f)] ?? String(f).replaceAll("_", " ")) : [];
        return by(fields.length ? `changed the ${fields.join(", ")}` : "changed the settings", `/o/${orgId}/settings`);
      }
      case "invitation.created":
        return by(`invited someone as ${role(m.role)}`, `/o/${orgId}/members`);
      case "invitation.accepted":
        return by(`joined the team as ${role(m.role)}`, `/o/${orgId}/members`);
      case "invitation.revoked":
        return by("cancelled an invitation", `/o/${orgId}/members`);
      case "membership.role_changed":
        return by(`changed a teammate's role to ${role(m.to)}`, `/o/${orgId}/members`);
      case "membership.removed":
        return by("removed a teammate", `/o/${orgId}/members`);
      case "membership.left":
        return by("left the team");
      case "inquiry_form.configured":
        return by(m.regenerated ? "made a new inquiry form link" : m.enabled ? "turned the inquiry form on" : "turned the inquiry form off", `/o/${orgId}/leads`);
      case "sample_data.loaded":
        return by("loaded example data");
      case "sample_data.removed":
        return by("removed the example data");
    }
    return by(r.action.replace(".", " ").replaceAll("_", " "));
  });

  return { entries, more };
}
