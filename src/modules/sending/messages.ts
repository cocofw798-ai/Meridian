/**
 * The words of every email and text message Meridian sends for a business,
 * in the customer's language (customers are addressed formally, as on their
 * pages). Amounts are left out on purpose: the link always shows what is
 * still to pay, so a message can never quote a stale amount.
 */

import { intlLocale, type Locale } from "@/lib/i18n/public";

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
  /** The customer's language; English when not given. */
  locale?: Locale;
};

export type Email = { subject: string; text: string; html: string };

/** A sensible customer language for a business, from its time zone. */
export function localeForTimeZone(timeZone: string | null | undefined): Locale {
  const tz = timeZone ?? "";
  if (/^Europe\/(Amsterdam|Brussels)$/.test(tz)) return "nl";
  if (/^Europe\/(Berlin|Vienna|Zurich|Busingen)$/.test(tz)) return "de";
  if (/^Europe\/(Paris|Monaco|Luxembourg)$/.test(tz)) return "fr";
  if (/^(Europe\/Madrid|Atlantic\/Canary|Africa\/Ceuta)$/.test(tz)) return "es";
  return "en";
}

/** The customer's page in their language. */
export function withLang(url: string, locale: Locale): string {
  return `${url}${url.includes("?") ? "&" : "?"}lang=${locale}`;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

function short(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function longDate(date: string, locale: Locale): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

function whenOf(iso: string, timeZone: string, locale: Locale): { day: string; time: string } {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone }),
    time: d.toLocaleTimeString(intlLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone }),
  };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

type Parts = { subject: string; lines: string[]; button: string | null };

/** Every sentence, per language. */
type Words = {
  hello: (name: string) => string;
  invoice: (label: string, title: string, business: string) => Parts;
  overdue: (label: string, title: string, date: string, business: string) => Parts;
  credit: (label: string, title: string, business: string) => Parts;
  quote: (title: string, business: string) => Parts;
  quoteReminder: (title: string) => Parts;
  booking: (business: string, day: string, time: string, phone: string | null) => Parts;
  signDoc: (business: string) => string;
  signBooking: (business: string) => string;
  footer: (business: string) => string;
  sms: {
    invoice: (who: string, label: string, title: string, url: string) => string;
    overdue: (who: string, label: string, date: string, url: string) => string;
    credit: (who: string, label: string, url: string) => string;
    quote: (who: string, title: string, url: string) => string;
    quoteReminder: (who: string, title: string, url: string) => string;
    booking: (who: string, time: string, phone: string | null) => string;
  };
};

const WORDS: Record<Locale, Words> = {
  en: {
    hello: (n) => `Hi ${n},`,
    invoice: (l, t, b) => ({ subject: `Invoice ${l} from ${b}`, lines: [`Here is invoice ${l} for ${t}.`, "You can see it and how to pay here:"], button: "See the invoice" }),
    overdue: (l, t, d, b) => ({ subject: `Reminder: invoice ${l} from ${b}`, lines: [`A friendly reminder that invoice ${l} (${t}) was due on ${d}.`, "You can see what is still to pay and how to pay here:"], button: "See the invoice" }),
    credit: (l, t, b) => ({ subject: `Credit note ${l} from ${b}`, lines: [`Here is credit note ${l} (${t}), so your records match ours.`], button: "See the credit note" }),
    quote: (t, b) => ({ subject: `Quote for ${t} from ${b}`, lines: [`Here is the quote for ${t}.`, "You can see it, ask a question or accept it here:"], button: "See the quote" }),
    quoteReminder: (t) => ({ subject: `Your quote for ${t}`, lines: [`Just checking in on the quote for ${t}.`, "You can see it, ask a question or accept it here:"], button: "See the quote" }),
    booking: (b, d, h, p) => ({ subject: `Reminder: your appointment tomorrow with ${b}`, lines: [`A reminder of your appointment with ${b} tomorrow, ${d}, at ${h}.`, p ? `Need to change it? Reply to this email or call ${p}.` : "Need to change it? Just reply to this email."], button: null }),
    signDoc: (b) => `Any questions? Just reply to this email.\n\nThank you!\n${b}`,
    signBooking: (b) => `See you then!\n${b}`,
    footer: (b) => `Sent with Meridian for ${b}`,
    sms: {
      invoice: (w, l, t, u) => `${w}: here is invoice ${l} for ${t}. See it and pay: ${u}`,
      overdue: (w, l, d, u) => `${w}: a reminder that invoice ${l} was due on ${d}. See it and pay: ${u}`,
      credit: (w, l, u) => `${w}: here is credit note ${l}: ${u}`,
      quote: (w, t, u) => `${w}: your quote for ${t} is ready. See it and reply: ${u}`,
      quoteReminder: (w, t, u) => `${w}: just checking in on your quote for ${t}: ${u}`,
      booking: (w, h, p) => `${w}: a reminder of your appointment tomorrow at ${h}. ${p ? `To change it, call ${p}.` : `To change it, contact ${w}.`}`,
    },
  },
  nl: {
    hello: (n) => `Beste ${n},`,
    invoice: (l, t, b) => ({ subject: `Factuur ${l} van ${b}`, lines: [`Hierbij factuur ${l} voor ${t}.`, "U kunt de factuur en de betaalgegevens hier bekijken:"], button: "Factuur bekijken" }),
    overdue: (l, t, d, b) => ({ subject: `Herinnering: factuur ${l} van ${b}`, lines: [`Een vriendelijke herinnering dat factuur ${l} (${t}) op ${d} betaald had moeten zijn.`, "U ziet hier wat er nog openstaat en hoe u kunt betalen:"], button: "Factuur bekijken" }),
    credit: (l, t, b) => ({ subject: `Creditnota ${l} van ${b}`, lines: [`Hierbij creditnota ${l} (${t}), zodat uw administratie klopt met de onze.`], button: "Creditnota bekijken" }),
    quote: (t, b) => ({ subject: `Offerte voor ${t} van ${b}`, lines: [`Hierbij de offerte voor ${t}.`, "U kunt de offerte hier bekijken, een vraag stellen of akkoord geven:"], button: "Offerte bekijken" }),
    quoteReminder: (t) => ({ subject: `Uw offerte voor ${t}`, lines: [`Even een berichtje over de offerte voor ${t}.`, "U kunt de offerte hier bekijken, een vraag stellen of akkoord geven:"], button: "Offerte bekijken" }),
    booking: (b, d, h, p) => ({ subject: `Herinnering: uw afspraak morgen met ${b}`, lines: [`Een herinnering aan uw afspraak met ${b} morgen, ${d}, om ${h}.`, p ? `Wilt u iets wijzigen? Beantwoord deze e-mail of bel ${p}.` : "Wilt u iets wijzigen? Beantwoord dan deze e-mail."], button: null }),
    signDoc: (b) => `Vragen? Beantwoord gewoon deze e-mail.\n\nHartelijk dank!\n${b}`,
    signBooking: (b) => `Tot dan!\n${b}`,
    footer: (b) => `Verstuurd met Meridian voor ${b}`,
    sms: {
      invoice: (w, l, t, u) => `${w}: hierbij factuur ${l} voor ${t}. Bekijken en betalen: ${u}`,
      overdue: (w, l, d, u) => `${w}: een herinnering dat factuur ${l} op ${d} betaald had moeten zijn. Bekijken en betalen: ${u}`,
      credit: (w, l, u) => `${w}: hierbij creditnota ${l}: ${u}`,
      quote: (w, t, u) => `${w}: uw offerte voor ${t} staat klaar. Bekijken en reageren: ${u}`,
      quoteReminder: (w, t, u) => `${w}: even een berichtje over uw offerte voor ${t}: ${u}`,
      booking: (w, h, p) => `${w}: een herinnering aan uw afspraak morgen om ${h}. ${p ? `Wijzigen? Bel ${p}.` : `Wijzigen? Neem contact op met ${w}.`}`,
    },
  },
  de: {
    hello: (n) => `Guten Tag ${n},`,
    invoice: (l, t, b) => ({ subject: `Rechnung ${l} von ${b}`, lines: [`anbei die Rechnung ${l} für ${t}.`, "Hier sehen Sie die Rechnung und wie Sie bezahlen können:"], button: "Rechnung ansehen" }),
    overdue: (l, t, d, b) => ({ subject: `Erinnerung: Rechnung ${l} von ${b}`, lines: [`eine freundliche Erinnerung, dass die Rechnung ${l} (${t}) am ${d} fällig war.`, "Hier sehen Sie, was noch offen ist und wie Sie bezahlen können:"], button: "Rechnung ansehen" }),
    credit: (l, t, b) => ({ subject: `Gutschrift ${l} von ${b}`, lines: [`anbei die Gutschrift ${l} (${t}), damit Ihre Unterlagen mit unseren übereinstimmen.`], button: "Gutschrift ansehen" }),
    quote: (t, b) => ({ subject: `Angebot für ${t} von ${b}`, lines: [`anbei das Angebot für ${t}.`, "Hier können Sie es ansehen, eine Frage stellen oder es annehmen:"], button: "Angebot ansehen" }),
    quoteReminder: (t) => ({ subject: `Ihr Angebot für ${t}`, lines: [`ich wollte kurz wegen des Angebots für ${t} nachfragen.`, "Hier können Sie es ansehen, eine Frage stellen oder es annehmen:"], button: "Angebot ansehen" }),
    booking: (b, d, h, p) => ({ subject: `Erinnerung: Ihr Termin morgen bei ${b}`, lines: [`eine Erinnerung an Ihren Termin bei ${b} morgen, ${d}, um ${h} Uhr.`, p ? `Möchten Sie etwas ändern? Antworten Sie auf diese E-Mail oder rufen Sie ${p} an.` : "Möchten Sie etwas ändern? Antworten Sie einfach auf diese E-Mail."], button: null }),
    signDoc: (b) => `Fragen? Antworten Sie einfach auf diese E-Mail.\n\nVielen Dank!\n${b}`,
    signBooking: (b) => `Bis dann!\n${b}`,
    footer: (b) => `Gesendet mit Meridian für ${b}`,
    sms: {
      invoice: (w, l, t, u) => `${w}: anbei Rechnung ${l} für ${t}. Ansehen und bezahlen: ${u}`,
      overdue: (w, l, d, u) => `${w}: Erinnerung, Rechnung ${l} war am ${d} fällig. Ansehen und bezahlen: ${u}`,
      credit: (w, l, u) => `${w}: anbei Gutschrift ${l}: ${u}`,
      quote: (w, t, u) => `${w}: Ihr Angebot für ${t} ist fertig. Ansehen und antworten: ${u}`,
      quoteReminder: (w, t, u) => `${w}: kurze Nachfrage zu Ihrem Angebot für ${t}: ${u}`,
      booking: (w, h, p) => `${w}: Erinnerung an Ihren Termin morgen um ${h} Uhr. ${p ? `Änderungen bitte unter ${p}.` : `Für Änderungen kontaktieren Sie bitte ${w}.`}`,
    },
  },
  fr: {
    hello: (n) => `Bonjour ${n},`,
    invoice: (l, t, b) => ({ subject: `Facture ${l} de ${b}`, lines: [`Voici la facture ${l} pour ${t}.`, "Vous pouvez la consulter et voir comment payer ici :"], button: "Voir la facture" }),
    overdue: (l, t, d, b) => ({ subject: `Rappel : facture ${l} de ${b}`, lines: [`Un petit rappel : la facture ${l} (${t}) était à régler le ${d}.`, "Vous pouvez voir ce qui reste à payer et comment payer ici :"], button: "Voir la facture" }),
    credit: (l, t, b) => ({ subject: `Avoir ${l} de ${b}`, lines: [`Voici l'avoir ${l} (${t}), pour que vos comptes correspondent aux nôtres.`], button: "Voir l'avoir" }),
    quote: (t, b) => ({ subject: `Devis pour ${t} de ${b}`, lines: [`Voici le devis pour ${t}.`, "Vous pouvez le consulter, poser une question ou l'accepter ici :"], button: "Voir le devis" }),
    quoteReminder: (t) => ({ subject: `Votre devis pour ${t}`, lines: [`Je reviens vers vous au sujet du devis pour ${t}.`, "Vous pouvez le consulter, poser une question ou l'accepter ici :"], button: "Voir le devis" }),
    booking: (b, d, h, p) => ({ subject: `Rappel : votre rendez-vous demain avec ${b}`, lines: [`Un rappel de votre rendez-vous avec ${b} demain, ${d}, à ${h}.`, p ? `Besoin de le modifier ? Répondez à cet e-mail ou appelez le ${p}.` : "Besoin de le modifier ? Répondez simplement à cet e-mail."], button: null }),
    signDoc: (b) => `Une question ? Répondez simplement à cet e-mail.\n\nMerci !\n${b}`,
    signBooking: (b) => `À demain !\n${b}`,
    footer: (b) => `Envoyé avec Meridian pour ${b}`,
    sms: {
      invoice: (w, l, t, u) => `${w} : voici la facture ${l} pour ${t}. Voir et payer : ${u}`,
      overdue: (w, l, d, u) => `${w} : rappel, la facture ${l} était à régler le ${d}. Voir et payer : ${u}`,
      credit: (w, l, u) => `${w} : voici l'avoir ${l} : ${u}`,
      quote: (w, t, u) => `${w} : votre devis pour ${t} est prêt. Voir et répondre : ${u}`,
      quoteReminder: (w, t, u) => `${w} : petit suivi de votre devis pour ${t} : ${u}`,
      booking: (w, h, p) => `${w} : rappel de votre rendez-vous demain à ${h}. ${p ? `Pour le modifier, appelez le ${p}.` : `Pour le modifier, contactez ${w}.`}`,
    },
  },
  es: {
    hello: (n) => `Hola, ${n}:`,
    invoice: (l, t, b) => ({ subject: `Factura ${l} de ${b}`, lines: [`Le enviamos la factura ${l} por ${t}.`, "Puede verla y consultar cómo pagar aquí:"], button: "Ver la factura" }),
    overdue: (l, t, d, b) => ({ subject: `Recordatorio: factura ${l} de ${b}`, lines: [`Le recordamos amablemente que la factura ${l} (${t}) vencía el ${d}.`, "Aquí puede ver lo pendiente y cómo pagar:"], button: "Ver la factura" }),
    credit: (l, t, b) => ({ subject: `Nota de crédito ${l} de ${b}`, lines: [`Le enviamos la nota de crédito ${l} (${t}), para que sus registros coincidan con los nuestros.`], button: "Ver la nota de crédito" }),
    quote: (t, b) => ({ subject: `Presupuesto para ${t} de ${b}`, lines: [`Le enviamos el presupuesto para ${t}.`, "Puede verlo, hacer una pregunta o aceptarlo aquí:"], button: "Ver el presupuesto" }),
    quoteReminder: (t) => ({ subject: `Su presupuesto para ${t}`, lines: [`Le escribimos para saber qué le pareció el presupuesto para ${t}.`, "Puede verlo, hacer una pregunta o aceptarlo aquí:"], button: "Ver el presupuesto" }),
    booking: (b, d, h, p) => ({ subject: `Recordatorio: su cita de mañana con ${b}`, lines: [`Le recordamos su cita con ${b} mañana, ${d}, a las ${h}.`, p ? `¿Necesita cambiarla? Responda a este email o llame al ${p}.` : "¿Necesita cambiarla? Responda a este email."], button: null }),
    signDoc: (b) => `¿Alguna pregunta? Responda a este email.\n\n¡Gracias!\n${b}`,
    signBooking: (b) => `¡Hasta mañana!\n${b}`,
    footer: (b) => `Enviado con Meridian para ${b}`,
    sms: {
      invoice: (w, l, t, u) => `${w}: le enviamos la factura ${l} por ${t}. Ver y pagar: ${u}`,
      overdue: (w, l, d, u) => `${w}: recordatorio, la factura ${l} vencía el ${d}. Ver y pagar: ${u}`,
      credit: (w, l, u) => `${w}: le enviamos la nota de crédito ${l}: ${u}`,
      quote: (w, t, u) => `${w}: su presupuesto para ${t} está listo. Ver y responder: ${u}`,
      quoteReminder: (w, t, u) => `${w}: ¿qué le pareció su presupuesto para ${t}? ${u}`,
      booking: (w, h, p) => `${w}: le recordamos su cita de mañana a las ${h}. ${p ? `Para cambiarla, llame al ${p}.` : `Para cambiarla, contacte con ${w}.`}`,
    },
  },
};

/** Subject, opening lines and button for the email. */
function emailParts(m: MessageInput, w: Words, locale: Locale): Parts {
  const k = m.kind;
  switch (k.type) {
    case "invoice":
      return k.overdueSince ? w.overdue(k.label, k.title, longDate(k.overdueSince, locale), m.business) : w.invoice(k.label, k.title, m.business);
    case "credit":
      return w.credit(k.label, k.title, m.business);
    case "quote":
      return k.reminder ? w.quoteReminder(k.title) : w.quote(k.title, m.business);
    case "booking": {
      const when = whenOf(k.startsAt, m.timeZone, locale);
      return w.booking(m.business, when.day, when.time, m.businessPhone || null);
    }
  }
}

export function buildEmail(m: MessageInput): Email {
  const locale = m.locale ?? "en";
  const w = WORDS[locale];
  const { subject, lines, button } = emailParts(m, w, locale);
  const hello = w.hello(firstName(m.customerName));
  const sign = m.kind.type === "booking" ? w.signBooking(m.business) : w.signDoc(m.business);
  const link = button && m.url ? m.url : null;
  const text = [hello, "", ...lines, ...(link ? [link] : []), "", sign].join("\n");

  const para = (s: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#27272a">${escapeHtml(s).replace(/\n/g, "<br>")}</p>`;
  const html = `<!doctype html>
<html lang="${locale}"><body style="margin:0;padding:0;background:#f4f4f5">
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
<p style="margin:14px 0 0;font-size:12px;color:#a1a1aa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">${escapeHtml(w.footer(m.business))}</p>
</td></tr>
</table>
</body></html>`;
  return { subject, text, html };
}

export function buildSms(m: MessageInput): string {
  const locale = m.locale ?? "en";
  const s = WORDS[locale].sms;
  const k = m.kind;
  const who = short(m.business, 40);
  const url = m.url ?? "";
  switch (k.type) {
    case "invoice":
      return k.overdueSince ? s.overdue(who, k.label, longDate(k.overdueSince, locale), url) : s.invoice(who, k.label, short(k.title, 40), url);
    case "credit":
      return s.credit(who, k.label, url);
    case "quote":
      return k.reminder ? s.quoteReminder(who, short(k.title, 40), url) : s.quote(who, short(k.title, 40), url);
    case "booking":
      return s.booking(who, whenOf(k.startsAt, m.timeZone, locale).time, m.businessPhone || null);
  }
}
