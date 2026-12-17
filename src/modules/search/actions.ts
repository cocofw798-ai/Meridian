"use server";

import { z } from "zod";
import { searchOrganization } from "./queries";
import type { SearchResult } from "./types";

/** Live results for the quick search (Ctrl+K). Membership is checked by searchOrganization and the database. */
export async function quickSearch(orgId: string, query: string): Promise<{ available: boolean; results: SearchResult[] }> {
  const id = z.uuid().safeParse(orgId);
  const q = query.trim().slice(0, 100);
  if (!id.success || q.length < 2) return { available: true, results: [] };
  const found = await searchOrganization(id.data, q);
  return { available: found.available, results: found.results.slice(0, 12) };
}
