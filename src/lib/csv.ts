/**
 * One cell of CSV. Quotes when needed, and defuses text a spreadsheet would
 * run as a formula (a customer can type "=HYPERLINK(...)" as their name).
 */
export function csvCell(value: string | number | null): string {
  let s = value === null ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
