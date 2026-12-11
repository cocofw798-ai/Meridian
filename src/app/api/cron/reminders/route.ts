import type { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { adminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { invoiceNumber } from "@/modules/invoices/status";
import { buildEmail, buildSms, localeForTimeZone, withLang, type Kind } from "@/modules/sending/messages";
import { emailConfigured, sendEmail, sendSms, smsConfigured } from "@/modules/sending/providers";

export const maxDuration = 60;

/** Stops well before the time limit above; whatever is left goes out tomorrow. */
const BUDGET_MS = 45_000;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Once a day (see vercel.json) Vercel calls this to send the automatic
 * reminders: overdue invoices, unanswered quotes and tomorrow's bookings, for
 * businesses that switched them on. Does nothing until CRON_SECRET, the
 * server key and an email or text-message account are set.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const channels = { email: emailConfigured(), sms: smsConfigured() };
  if (!adminConfigured() || (!channels.email && !channels.sms)) return Response.json({ skipped: "sending is not set up" });

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("due_reminders");
  if (error) {
    console.error("[reminders]", error.message);
    return Response.json({ error: "could not list reminders" }, { status: 500 });
  }

  const started = Date.now();
  let sent = 0;
  let failed = 0;
  for (const r of data ?? []) {
    if (Date.now() - started > BUDGET_MS) break;
    const channel = r.channel === "sms" ? "sms" : "email";
    if (!channels[channel] || !r.recipient) continue;

    let kind: Kind;
    let url: string | null = null;
    if (r.target_type === "invoice" && r.public_key && r.due_date) {
      kind = { type: "invoice", label: invoiceNumber(r.number ?? null), title: r.title ?? "", overdueSince: r.due_date };
      url = `${env.siteUrl}/i/${r.public_key}`;
    } else if (r.target_type === "quote" && r.public_key) {
      kind = { type: "quote", title: r.title ?? "", reminder: true };
      url = `${env.siteUrl}/q/${r.public_key}`;
    } else if (r.target_type === "booking" && r.starts_at) {
      kind = { type: "booking", startsAt: r.starts_at };
    } else continue;

    const claim = await admin.rpc("claim_reminder", {
      p_organization_id: r.organization_id,
      p_channel: channel,
      p_target_type: r.target_type,
      p_target_id: r.target_id,
      p_recipient: r.recipient,
    });
    const messageId = claim.data;
    if (claim.error || !messageId) continue;

    const locale = localeForTimeZone(r.timezone);
    const input = {
      kind,
      business: r.organization_name,
      businessPhone: r.business_phone ?? null,
      customerName: r.customer_name ?? "",
      url: url ? withLang(url, locale) : null,
      timeZone: r.timezone || "UTC",
      locale,
    };
    const result =
      channel === "email"
        ? await sendEmail({ fromName: r.organization_name, to: r.recipient, replyTo: r.reply_to ?? null, ...buildEmail(input), idempotencyKey: messageId })
        : await sendSms({ to: r.recipient, body: buildSms(input) });
    await admin.rpc("finish_reminder", { p_message_id: messageId, p_ok: result.ok, p_error: result.ok ? undefined : result.error });
    if (result.ok) sent += 1;
    else failed += 1;
  }
  return Response.json({ sent, failed });
}
