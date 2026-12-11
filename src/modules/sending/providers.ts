import "server-only";

/**
 * The two outside services that deliver messages. Both stay off until their
 * settings are added in Vercel (see docs/SENDING.md):
 *   email: RESEND_API_KEY and EMAIL_FROM (an address on your own domain)
 *   text:  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM, plus
 *          SMS_DEFAULT_COUNTRY (like 31) to accept local numbers such as 06…
 * The keys are read here on the server only and never reach the browser.
 */

export type SendResult = { ok: true } | { ok: false; error: string };

const TIMEOUT_MS = 10_000;

function setting(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function emailConfigured(): boolean {
  return Boolean(setting("RESEND_API_KEY") && setting("EMAIL_FROM"));
}

export function smsConfigured(): boolean {
  return Boolean(
    setting("TWILIO_ACCOUNT_SID") && setting("TWILIO_AUTH_TOKEN") && (setting("TWILIO_FROM") || setting("TWILIO_MESSAGING_SERVICE_SID")),
  );
}

export function sendingStatus(): { email: boolean; sms: boolean } {
  return { email: emailConfigured(), sms: smsConfigured() };
}

/** A display name that can't break the From header. */
function headerName(name: string): string {
  return name.replace(/["<>\\\r\n]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "Meridian";
}

function failure(service: string, status: number): SendResult {
  if (status === 401 || status === 403) return { ok: false, error: `${service} refused the key` };
  if (status === 429) return { ok: false, error: `${service} is busy or the limit is reached` };
  if (status >= 500) return { ok: false, error: `${service} is not answering` };
  return { ok: false, error: `${service} could not deliver it (${status})` };
}

export async function sendEmail(message: {
  fromName: string;
  to: string;
  replyTo?: string | null;
  subject: string;
  text: string;
  html: string;
  /** The same key never sends twice, even if this is retried. */
  idempotencyKey: string;
}): Promise<SendResult> {
  const key = setting("RESEND_API_KEY");
  const from = setting("EMAIL_FROM");
  if (!key || !from) return { ok: false, error: "Email sending is not set up" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotencyKey,
      },
      body: JSON.stringify({
        from: `${headerName(message.fromName)} <${from}>`,
        to: [message.to],
        reply_to: message.replyTo || undefined,
        subject: message.subject.replace(/[\r\n]+/g, " ").slice(0, 200),
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    return res.ok ? { ok: true } : failure("The email service", res.status);
  } catch {
    return { ok: false, error: "The email service did not answer" };
  }
}

/**
 * A phone number in international form (+31612345678), or null. Local
 * numbers (06…) work only when SMS_DEFAULT_COUNTRY says which country.
 */
export function toInternational(raw: string, defaultCountry = setting("SMS_DEFAULT_COUNTRY")): string | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  let full: string | null = null;
  if (/^\(?\s*\+/.test(trimmed)) full = digits;
  else if (digits.startsWith("00")) full = digits.slice(2);
  else if (digits.startsWith("0") && defaultCountry && /^\d{1,3}$/.test(defaultCountry)) full = defaultCountry + digits.slice(1);
  if (!full || full.length < 8 || full.length > 15 || full.startsWith("0")) return null;
  return `+${full}`;
}

export async function sendSms(message: { to: string; body: string }): Promise<SendResult> {
  const sid = setting("TWILIO_ACCOUNT_SID");
  const token = setting("TWILIO_AUTH_TOKEN");
  const from = setting("TWILIO_FROM");
  const service = setting("TWILIO_MESSAGING_SERVICE_SID");
  if (!sid || !token || !(from || service)) return { ok: false, error: "Text messages are not set up" };
  if (!/^AC[0-9a-f]{32}$/i.test(sid)) return { ok: false, error: "The text-message account id looks wrong" };
  const to = toInternational(message.to);
  if (!to) return { ok: false, error: "Add the country code to the phone number, like +31 6 1234 5678" };

  const form = new URLSearchParams({ To: to, Body: message.body.slice(0, 600) });
  if (service) form.set("MessagingServiceSid", service);
  else if (from) form.set("From", from);
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (res.status === 400) return { ok: false, error: "The text-message service rejected the number" };
    return res.ok ? { ok: true } : failure("The text-message service", res.status);
  } catch {
    return { ok: false, error: "The text-message service did not answer" };
  }
}
