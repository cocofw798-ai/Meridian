import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { mergeSuggestions, normalize, suggestFields, suggestRoles, suggestSchools, type Suggestion } from "@/lib/suggest";
import { listMyOrganizations } from "@/modules/organizations/queries";

const KINDS = ["school", "field", "role", "company"] as const;
type Kind = (typeof KINDS)[number];

/** Escapes LIKE wildcards so what people type is matched literally. */
function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * What others in the community already entered: their custom schools,
 * companies and roles, most used first.
 */
async function fromCommunity(column: "place" | "title", kind: "education" | "work", q: string): Promise<Suggestion[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_credentials").select(column).eq("kind", kind).ilike(column, likePattern(q)).limit(200);
  if (error || !data) return [];
  const counts = new Map<string, { value: string; n: number }>();
  for (const row of data as Array<Record<string, string>>) {
    const value = row[column];
    const key = normalize(value);
    const hit = counts.get(key);
    if (hit) hit.n++;
    else counts.set(key, { value, n: 1 });
  }
  return [...counts.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map(({ value, n }) => ({ value, hint: n === 1 ? "On 1 profile" : `On ${n} profiles` }));
}

async function suggest(kind: Kind, q: string): Promise<Suggestion[]> {
  switch (kind) {
    case "school":
      return mergeSuggestions(suggestSchools(q), q.length >= 2 ? await fromCommunity("place", "education", q) : []);
    case "field":
      return suggestFields(q);
    case "role":
      return mergeSuggestions(suggestRoles(q), await fromCommunity("title", "work", q));
    case "company": {
      const nq = normalize(q);
      const mine = (await listMyOrganizations())
        .filter((o) => normalize(o.name).includes(nq))
        .map((o) => ({ value: o.name, hint: "Your business" }));
      return mergeSuggestions(mine, await fromCommunity("place", "work", q));
    }
  }
}

/** Typeahead suggestions for the education and work forms. Signed-in people only. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ items: [] }, { status: 401 });

  const kind = request.nextUrl.searchParams.get("kind") as Kind | null;
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (!kind || !KINDS.includes(kind) || !q) return Response.json({ items: [] });

  const items = await suggest(kind, q);
  return Response.json({ items }, { headers: { "Cache-Control": "private, max-age=120" } });
}
