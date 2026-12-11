/**
 * Quote options ("Good / Better / Best") and optional extras: which lines
 * count towards a total. Mirrors private.quote_totals in the database, so
 * the customer sees the same total the business will.
 */

export type OptionLine = {
  id?: string;
  package: number | null;
  optional: boolean;
  subtotalMinor: number;
  taxMinor: number;
};

/** Whether a line counts, for the given option and ticked extras. */
export function lineCounts(line: OptionLine, names: string[] | null, pkg: number, extras: ReadonlySet<string>): boolean {
  if (names && line.package !== null && line.package !== pkg) return false;
  if (line.optional) return line.id !== undefined && extras.has(line.id);
  return true;
}

/** Whether a line can be part of the given option at all (extras included). */
export function lineInOption(line: OptionLine, names: string[] | null, pkg: number): boolean {
  return !names || line.package === null || line.package === pkg;
}

export function totalsFor(lines: OptionLine[], names: string[] | null, pkg: number, extras: ReadonlySet<string> = new Set()) {
  let subtotalMinor = 0;
  let taxMinor = 0;
  for (const l of lines) {
    if (!lineCounts(l, names, pkg, extras)) continue;
    subtotalMinor += l.subtotalMinor;
    taxMinor += l.taxMinor;
  }
  return { subtotalMinor, taxMinor, totalMinor: subtotalMinor + taxMinor };
}

/** The option that counts: the customer's choice, else the recommended one, else the first. */
export function effectiveOption(chosen: number | null, recommended: number | null): number {
  return chosen ?? recommended ?? 1;
}

export const DEFAULT_OPTION_NAMES = ["Good", "Better", "Best"];
