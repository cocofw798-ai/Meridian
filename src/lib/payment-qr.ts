/**
 * The European payment QR code ("EPC QR", also called GiroCode): a
 * customer scans it with their banking app and the transfer is filled in
 * with the business's IBAN, the amount and the invoice number. Free, no
 * payment provider involved. Only for euro amounts to SEPA accounts.
 */
import { encode } from "uqr";

/** IBAN length per SEPA country. */
const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27,
  GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27,
  MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24, SM: 27, VA: 22,
};

/** The ISO 13616 check: the IBAN read as a number leaves 1 when divided by 97. */
export function isValidIban(iban: string): boolean {
  const s = iban.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s) || IBAN_LENGTHS[s.slice(0, 2)] !== s.length) return false;
  let rest = 0;
  for (const ch of s.slice(4) + s.slice(0, 4)) {
    const digits = ch >= "A" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest === 1;
}

/** The first valid SEPA IBAN in free text ("IBAN NL91 ABNA 0417 1643 00"), without spaces. */
export function findIban(text: string): string | null {
  for (const m of text.toUpperCase().matchAll(/\b([A-Z]{2})\d{2}(?: ?[A-Z0-9]){11,31}/g)) {
    const length = IBAN_LENGTHS[m[1]];
    if (!length) continue;
    const candidate = m[0].replace(/ /g, "").slice(0, length);
    if (isValidIban(candidate)) return candidate;
  }
  return null;
}

/** The text inside the QR code, or null when this payment can't have one. */
export function epcPayload(p: { name: string; iban: string; amountMinor: number; currency: string; reference: string }): string | null {
  if (p.currency !== "EUR" || !Number.isSafeInteger(p.amountMinor)) return null;
  if (p.amountMinor < 1 || p.amountMinor > 99_999_999_999) return null;
  const name = p.name.replace(/\s+/g, " ").trim().slice(0, 70);
  if (!name || !isValidIban(p.iban)) return null;
  const amount = `EUR${Math.floor(p.amountMinor / 100)}.${String(p.amountMinor % 100).padStart(2, "0")}`;
  const reference = p.reference.replace(/\s+/g, " ").trim().slice(0, 140);
  // Service tag, version 002 (no BIC needed in the EEA), UTF-8, SEPA transfer,
  // BIC, name, IBAN, amount, purpose, structured reference, unstructured reference.
  return ["BCD", "002", "1", "SCT", "", name, p.iban.replace(/\s+/g, ""), amount, "", "", reference].join("\n");
}

/** The QR code as one SVG path (dark squares), for drawing at any size. */
export function qrPath(text: string): { size: number; d: string } {
  // Medium error correction, as the EPC guideline asks; a 4-module quiet zone.
  const { data, size } = encode(text, { ecc: "M", border: 4 });
  let d = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!data[y][x]) continue;
      let run = 1;
      while (x + run < size && data[y][x + run]) run++;
      d += `M${x} ${y}h${run}v1h-${run}z`;
      x += run - 1;
    }
  }
  return { size, d };
}
