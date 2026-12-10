import "server-only";
import SCHOOL_ROWS from "./schools.json";
import { EXTRA_SCHOOLS, SCHOOL_ALIASES } from "./schools-extra";
import { FIELDS_OF_STUDY, ROLES } from "./lists";

/**
 * Typeahead for profiles: schools (an open list of ~10,000 universities, MIT
 * licence, see schools.LICENSE.txt), fields of study and job titles.
 */

export type Suggestion = { value: string; hint?: string };

const LIMIT = 8;

/** Little words left out of acronyms: "Massachusetts Institute of Technology" is MIT. */
const STOP = new Set([
  "of", "the", "and", "for", "in", "at", "de", "la", "le", "les", "des", "du", "der", "die", "das", "di", "da", "do", "dos",
  "y", "e", "et", "und", "zu", "van", "von", "del",
]);

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

type Entry = { name: string; hint?: string; norm: string; words: string[]; acronym: string; boost: number };

function entry(name: string, hint?: string, boost = 0): Entry {
  const norm = normalize(name);
  const words = norm.split(" ").filter(Boolean);
  const acronym = words
    .filter((w) => !STOP.has(w))
    .map((w) => w[0])
    .join("");
  return { name, hint, norm, words, acronym, boost };
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
function countryName(code: string): string | undefined {
  try {
    return regionNames.of(code);
  } catch {
    return undefined;
  }
}

let schoolIndex: Entry[] | null = null;
function schools(): Entry[] {
  if (schoolIndex) return schoolIndex;
  const famous = new Set(Object.values(SCHOOL_ALIASES));
  const rows = [...(SCHOOL_ROWS as Array<[string, string]>), ...EXTRA_SCHOOLS];
  schoolIndex = rows.map(([name, cc]) => entry(name, countryName(cc), famous.has(name) ? 8 : 0));
  return schoolIndex;
}

/** Majors most people pick, shown first when several match. */
const POPULAR = new Set([
  "Mechanical Engineering", "Electrical Engineering", "Civil Engineering", "Computer Science", "Computer Engineering",
  "Software Engineering", "Chemical Engineering", "Business Administration", "Economics", "Psychology", "Medicine", "Law",
  "Nursing", "Architecture", "Marketing", "Finance", "Owner", "Founder", "Software Engineer", "Electrician", "Plumber",
]);
const fieldIndex = FIELDS_OF_STUDY.map((f) => entry(f, undefined, POPULAR.has(f) ? 5 : 0));
const roleIndex = ROLES.map((r) => entry(r, undefined, POPULAR.has(r) ? 5 : 0));

function score(e: Entry, q: string, tokens: string[]): number {
  if (e.norm === q) return 100;
  const compact = q.replace(/ /g, "");
  if (compact.length >= 2 && e.acronym === compact) return 85;
  if (e.norm.startsWith(q)) return 75;
  if (tokens.every((t) => e.words.some((w) => w.startsWith(t)))) return 60;
  if (q.length >= 3 && e.norm.includes(q)) return 40;
  return 0;
}

function search(index: Entry[], query: string, minLength = 1): Suggestion[] {
  const q = normalize(query);
  if (q.length < minLength) return [];
  const tokens = q.split(" ");
  const hits: Array<[Entry, number]> = [];
  for (const e of index) {
    const s = score(e, q, tokens);
    if (s > 0) hits.push([e, s + e.boost]);
  }
  hits.sort((a, b) => b[1] - a[1] || a[0].name.length - b[0].name.length || a[0].name.localeCompare(b[0].name));
  return hits.slice(0, LIMIT).map(([e]) => ({ value: e.name, hint: e.hint }));
}

export function suggestSchools(query: string): Suggestion[] {
  const results = search(schools(), query, 2);
  const alias = SCHOOL_ALIASES[normalize(query).replace(/ +/g, " ")] ?? SCHOOL_ALIASES[query.trim().toLowerCase()];
  if (!alias) return results;
  const target = schools().find((e) => e.name === alias);
  const first: Suggestion = { value: alias, hint: target?.hint };
  return [first, ...results.filter((r) => r.value !== alias)].slice(0, LIMIT);
}

export function suggestFields(query: string): Suggestion[] {
  return search(fieldIndex, query);
}

export function suggestRoles(query: string): Suggestion[] {
  return search(roleIndex, query);
}

/**
 * For people search: the full school names a short query stands for, so
 * "MIT" also finds people who picked "Massachusetts Institute of Technology".
 */
export function expandSchoolQuery(query: string): string[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const alias = SCHOOL_ALIASES[q] ?? SCHOOL_ALIASES[query.trim().toLowerCase()];
  if (alias) return [alias];
  const compact = q.replace(/ /g, "");
  if (compact.length < 2 || compact.length > 8) return [];
  return schools()
    .filter((e) => e.acronym === compact)
    .sort((a, b) => b.boost - a.boost)
    .slice(0, 5)
    .map((e) => e.name);
}

/** Merges two suggestion lists, without repeats (ignoring case and accents). */
export function mergeSuggestions(first: Suggestion[], second: Suggestion[], limit = LIMIT): Suggestion[] {
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const s of [...first, ...second]) {
    const key = normalize(s.value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}
