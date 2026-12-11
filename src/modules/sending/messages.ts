/**
 * The words of every email and text message Meridian sends for a business.
 * Amounts are left out on purpose: the link always shows what is still to
 * pay, so a message can never quote a stale amount.
 */

export type Kind =
  | { type: "invoice"; label: string; title: string; overdueSince: string | null }
  | { type: "credit"; label: string; title: string }
  | { type: "quote"; title: string; reminder: boolean }
  | { type: "booking"; startsAt: string };

export type MessageInput = {
  kind: Kind;
  business: string;
  businessPhone?: string | null;
  customerName: string;
  /** The customer's page for the document; none for bookings. */
  url: string | null;
  timeZone: string;
};

export type Email = { subject: string; text: string; html: string };

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

function short(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function longDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

function whenOf(iso: string, timeZone: string): { day: string; time: string } {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }),
  };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Subject, opening lines and button for the email. */
function emailParts(m: MessageInput): { subject: string; lines: string[]; button: string | null } {
  const k = m.kind;
  switch (k.type) {
    case "invoice":
      return k.overdueSince
        ? {
            subject: `Reminder: invoice ${k.label} from ${m.business}`,
            lines: [
              `A friendly reminder that invoice ${k.label} (${k.title}) was due on ${longDate(k.overdueSince)}.`,
              "You can see what is still to pay and how to pay here:",
            ],
            button: "See the invoice",
          }
        : {
            subject: `Invoice ${k.label} from ${m.business}`,
            lines: [`Here is invoice ${k.label} for ${k.title}.`, "You can see it and how to pay here:"],
            button: "See the invoice",
          };
    case "credit":
      return {
        subject: `Credit note ${k.label} from ${m.business}`,
        lines: [`Here is credit note ${k.label} (${k.title}), so your records match ours.`],
        button: "See the credit note",
      };
    case "quote":
      return k.reminder
        ? {
            subject: `Your quote for ${k.title}`,
            lines: [`Just checking in on the quote for ${k.title}.`, "You can see it, ask a question or accept it here:"],
            button: "See the quote",
          }
        : {
            subject: `Quote for ${k.title} from ${m.business}`,
            lines: [`Here is the quote for ${k.title}.`, "You can see it, ask a question or accept it here:"],
            button: "See the quote",
          };
    case "booking": {
      const when = whenOf(k.startsAt, m.timeZone);
      return {
        subject: `Reminder: your appointment tomorrow with ${m.business}`,
        lines: [
          `A reminder of your appointment with ${m.business} tomorrow, ${when.day}, at ${when.time}.`,
          m.businessPhone ? `Need to change it? Reply to this email or call ${m.businessPhone}.` : "Need to change it? Just reply to this email.",
        ],
        button: null,
      };
    }
  }
}

export function buildEmail(m: MessageInput): Email {
  const { subject, lines, button } = emailParts(m);
  const hello = `Hi ${firstName(m.customerName)},`;
  const sign = m.kind.type === "booking" ? `See you then!\n${m.business}` : `Any questions? Just reply to this email.\n\nThank you!\n${m.business}`;
  const link = button && m.url ? m.url : null;
  const text = [hello, "", ...lines, ...(link ? [link] : []), "", sign].join("\n");

  const para = (s: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#27272a">${escapeHtml(s).replace(/\n/g, "<br>")}</p>`;
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f4f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<tr><td>
<p style="margin:0 0 20px;font-size:14px;font-weight:600;color:#71717a">${escapeHtml(m.business)}</p>
${para(hello)}
${lines.map(para).join("\n")}
${link && button ? `<p style="margin:22px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:13px 22px;border-radius:12px">${escapeHtml(button)}</a></p>` : ""}
${para(sign)}
</td></tr>
</table>
<p style="margin:14px 0 0;font-size:12px;color:#a1a1aa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">Sent with Meridian for ${escapeHtml(m.business)}</p>
</td></tr>
</table>
</body></html>`;
  return { subject, text, html };
}

export function buildSms(m: MessageInput): string {
  const k = m.kind;
  const who = short(m.business, 40);
  switch (k.type) {
    case "invoice":
      return k.overdueSince
        ? `${who}: a reminder that invoice ${k.label} was due on ${longDate(k.overdueSince)}. See it and pay: ${m.url}`
        : `${who}: here is invoice ${k.label} for ${short(k.title, 40)}. See it and pay: ${m.url}`;
    case "credit":
      return `${who}: here is credit note ${k.label}: ${m.url}`;
    case "quote":
      return k.reminder
        ? `${who}: just checking in on your quote for ${short(k.title, 40)}: ${m.url}`
        : `${who}: your quote for ${short(k.title, 40)} is ready. See it and reply: ${m.url}`;
    case "booking": {
      const when = whenOf(k.startsAt, m.timeZone);
      const change = m.businessPhone ? `To change it, call ${m.businessPhone}.` : `To change it, contact ${who}.`;
      return `${who}: a reminder of your appointment tomorrow at ${when.time}. ${change}`;
    }
  }
}
