"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { invoiceNumber, todayIn } from "@/modules/invoices/status";
import { quoteNumber } from "@/modules/quotes/status";
import { isLocale } from "@/lib/i18n/public";
import { buildEmail, buildSms, localeForTimeZone, withLang, type Kind } from "./messages";
import { emailConfigured, sendEmail, sendSms, smsConfigured } from "./providers";

const sendInput = z.object({
  organizationId: z.uuid(),
  kind: z.enum(["quote", "invoice"]),
  id: z.uuid(),
  channel: z.enum(["email", "sms"]),
});

/** Database refusals, in words for the person sending. */
function beginError(message: string, channel: "email" | "sms"): string {
  const m = message.toLowerCase();
  if (m.includes("no email address")) return "This customer has no email address. Add one to the document first.";
  if (m.includes("no phone number")) return "This customer has no phone number. Add one to the customer first.";
  if (m.includes("daily sending limit")) return `Your business reached today's limit for ${channel === "email" ? "emails" : "text messages"}. Try again tomorrow.`;
  if (m.includes("3 times today")) return "Already sent 3 times today. Try again tomorrow.";
  if (m.includes("only a sent document")) return "Send it first, then it can go to the customer.";
  if (m.includes("not allowed") || m.includes("permission denied")) return "You don't have permission to do that.";
  return "Sending isn't ready yet. Please try again later.";
}

/**
 * Sends a sent quote or invoice straight to the customer, by email or text
 * message. The database picks the address from the document, records the
 * message and applies the daily limits; this only delivers it.
 */
export async function sendToCustomer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = sendInput.safeParse(formValues(formData, ["organizationId", "kind", "id", "channel"]));
  if (!parsed.success) return errorState("Something went wrong. Please try again.");
  const { organizationId, kind, id, channel } = parsed.data;
  if (channel === "email" ? !emailConfigured() : !smsConfigured()) {
    return errorState(channel === "email" ? "Sending email isn't switched on yet." : "Text messages aren't switched on yet.");
  }

  const supabase = await createClient();
  const [orgRes, docRes] = await Promise.all([
    supabase.from("organizations").select("name, timezone, contact_email, contact_phone").eq("id", organizationId).maybeSingle(),
    kind === "invoice"
      ? supabase
          .from("invoices")
          .select("number, title, customer_name, public_key, status, due_date, credit_for")
          .eq("organization_id", organizationId)
          .eq("id", id)
          .maybeSingle()
      : supabase
          .from("quotes")
          .select("number, title, customer_name, public_key, status")
          .eq("organization_id", organizationId)
          .eq("id", id)
          .maybeSingle(),
  ]);
  const org = orgRes.data;
  const doc = docRes.data as
    | { number: number | null; title: string; customer_name: string; public_key: string; status: string; due_date?: string | null; credit_for?: string | null }
    | null;
  if (!org || !doc) return errorState("That document was not found.");

  let what: Kind;
  let url: string;
  if (kind === "invoice") {
    const label = invoiceNumber(doc.number);
    url = `${env.siteUrl}/i/${doc.public_key}`;
    const overdue = doc.status === "sent" && doc.due_date && doc.due_date < todayIn(org.timezone) ? doc.due_date : null;
    what = doc.credit_for ? { type: "credit", label, title: doc.title } : { type: "invoice", label, title: doc.title, overdueSince: overdue };
  } else {
    url = `${env.siteUrl}/q/${doc.public_key}`;
    what = { type: "quote", title: doc.number ? `${doc.title} (${quoteNumber(doc.number)})` : doc.title, reminder: false };
  }

  const begun = await supabase.rpc("begin_outbound", {
    p_organization_id: organizationId,
    p_channel: channel,
    p_target_type: kind,
    p_target_id: id,
  });
  const row = begun.data?.[0];
  if (begun.error || !row) return errorState(beginError(begun.error?.message ?? "", channel));

  const lang = formData.get("lang");
  const locale = isLocale(lang) ? lang : localeForTimeZone(org.timezone);
  const input = { kind: what, business: org.name, businessPhone: org.contact_phone, customerName: doc.customer_name, url: withLang(url, locale), timeZone: org.timezone, locale };
  const result =
    channel === "email"
      ? await sendEmail({ fromName: org.name, to: row.send_to, replyTo: org.contact_email || user.email, ...buildEmail(input), idempotencyKey: row.message_id })
      : await sendSms({ to: row.send_to, body: buildSms(input) });

  await supabase.rpc("finish_outbound", { p_message_id: row.message_id, p_ok: result.ok, p_error: result.ok ? undefined : result.error });
  refresh();
  if (!result.ok) return errorState(`Not sent: ${result.error}.`);
  return { status: "success", message: channel === "email" ? `Emailed to ${row.send_to}.` : `Text message sent to ${row.send_to}.` };
}

const remindInput = z.object({ organizationId: z.uuid() });

/** Owners switch automatic reminders on or off, per channel. */
export async function setAutoReminders(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = remindInput.safeParse(formValues(formData, ["organizationId"]));
  if (!parsed.success) return errorState("Invalid organization.");
  const byEmail = formData.get("remindByEmail") === "on" && emailConfigured();
  const bySms = formData.get("remindBySms") === "on" && smsConfigured();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .update({ remind_by_email: byEmail, remind_by_sms: bySms })
    .eq("id", parsed.data.organizationId)
    .select("id");
  if (error) return errorState("Automatic reminders aren't ready yet. Please try again later.");
  if (!data?.length) return errorState("Only owners can change this.");
  refresh();
  return { status: "success", message: byEmail || bySms ? "Automatic reminders are on." : "Automatic reminders are off." };
}
