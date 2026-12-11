/**
 * One cell of CSV. Quotes when needed, and defuses text a spreadsheet would
 * run as a formula (a customer can type "=HYPERLINK(...)" as their name).
 */
export function csvCell(value: string | number | null): string {
  let s = value === null ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Reads CSV text (comma, semicolon or tab; quoted fields) into rows of cells. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1] as const);
  const delim = counts.sort((a, b) => b[1] - a[1])[0][1] > 0 ? counts[0][0] : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const NAME = /^(full ?name|name|naam|nom|nombre|kunde|klant|customer|client|contact|company|bedrijf|firma|empresa)$/i;
const FIRST = /^(first ?name|voornaam|vorname|prénom|prenom|nombre de pila)$/i;
const LAST = /^(last ?name|surname|achternaam|nachname|nom de famille|apellidos?)$/i;
const EMAIL = /^(e-?mail|email address|e-mailadres|correo|courriel)/i;
const PHONE = /^(phone|telephone|tel\.?|telefoon|telefon|téléphone|telefono|teléfono|mobile|mobiel|mobil|gsm|cell)/i;

export type ImportRow = { name: string; email: string; phone: string };

/** Picks name, email and phone columns from the header row (or guesses from the data). */
export function rowsToContacts(rows: string[][]): { contacts: ImportRow[]; header: boolean } {
  if (!rows.length) return { contacts: [], header: false };
  const head = rows[0].map((h) => h.trim());
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  let name = find(NAME);
  const first = find(FIRST);
  const last = find(LAST);
  let email = find(EMAIL);
  let phone = find(PHONE);
  const header = name >= 0 || first >= 0 || email >= 0 || phone >= 0;
  const body = header ? rows.slice(1) : rows;
  if (!header) {
    // No header: the cell with an @ is the email, digits are the phone, the first other cell is the name.
    const sample = rows[0];
    email = sample.findIndex((c) => c.includes("@"));
    phone = sample.findIndex((c, i) => i !== email && /\d{6,}/.test(c.replace(/\D/g, "")));
    name = sample.findIndex((_, i) => i !== email && i !== phone);
  }
  const contacts = body.map((r) => {
    const cell = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const fullName = name >= 0 ? cell(name) : [cell(first), cell(last)].filter(Boolean).join(" ");
    return { name: fullName || [cell(first), cell(last)].filter(Boolean).join(" "), email: cell(email), phone: cell(phone) };
  });
  return { contacts: contacts.filter((c) => c.name || c.email || c.phone), header };
}
