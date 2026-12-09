/**
 * A WhatsApp link with a prefilled message. The number is only used when it
 * is in international form (+31…, 0031…); WhatsApp cannot place a local
 * number, so then the person picks the chat themselves.
 */
export function whatsappUrl(phone: string | null | undefined, text: string): string {
  const raw = phone?.trim() ?? "";
  let digits = "";
  if (raw.startsWith("+")) digits = raw.replace(/\D/g, "");
  else if (raw.startsWith("00")) digits = raw.replace(/\D/g, "").slice(2);
  if (digits.length < 8) digits = "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
