import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import type { Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";
import { expandSchoolQuery } from "@/lib/suggest";

export type CommunityProfile = Tables<"community_profiles">;
export type Credential = Tables<"community_credentials">;

export type FeedPost = {
  id: string;
  body: string;
  businessName: string | null;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorHeadline: string;
  authorOpenToWork: boolean;
};

export type PersonCard = CommunityProfile & { highlight: Credential | null };

export type InboxRow = {
  threadId: string;
  otherId: string;
  otherName: string | null;
  otherHeadline: string | null;
  lastMessage: string | null;
  lastMessageAt: string;
  lastFromMe: boolean;
  unread: boolean;
};

export type ThreadMessage = { id: string; body: string; createdAt: string; mine: boolean };

/** Codes PostgREST and Postgres use when a table or function doesn't exist yet. */
const NOT_INSTALLED = new Set(["PGRST205", "PGRST202", "42P01", "42883"]);

type DbError = { code?: string; message?: string } | null;

function fail(what: string, error: DbError): never {
  console.error("[community]", what, error?.code, error?.message);
  throw new Error(`Could not load ${what}`);
}

/**
 * False until the community migration has been applied to the database, so
 * the pages can say so instead of crashing.
 */
export const communityAvailable = cache(async (): Promise<boolean> => {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("community_profiles").select("user_id").limit(1);
  if (!error) return true;
  if (NOT_INSTALLED.has(error.code ?? "")) return false;
  fail("the community", error);
});

export const getMyCommunityProfile = cache(async (): Promise<CommunityProfile | null> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_profiles").select("*").eq("user_id", user.id).maybeSingle();
  if (error) fail("your profile", error);
  return data;
});

/** Education first (newest first), then work (current jobs first). */
function sortCredentials(rows: Credential[]): Credential[] {
  const rank = (c: Credential) => (c.kind === "work" ? (c.status === "current" ? 0 : 1) : c.status === "studying" ? 2 : 3);
  return [...rows].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (b.end_year ?? 9999) - (a.end_year ?? 9999) ||
      (b.start_year ?? 0) - (a.start_year ?? 0) ||
      a.created_at.localeCompare(b.created_at),
  );
}

export async function getCommunityProfile(userId: string): Promise<{ profile: CommunityProfile; credentials: Credential[] } | null> {
  await requireUser();
  const supabase = await createClient();
  const [profile, credentials] = await Promise.all([
    supabase.from("community_profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("community_credentials").select("*").eq("user_id", userId),
  ]);
  if (profile.error) fail("the profile", profile.error);
  if (credentials.error) fail("the profile", credentials.error);
  if (!profile.data) return null;
  return { profile: profile.data, credentials: sortCredentials(credentials.data) };
}

export const PAGE_SIZE = 20;

/**
 * Newest posts first. `before` is the created_at of the last post on the
 * previous page. Row-level security already hides posts from blocked people
 * and posts that were reported.
 */
export async function listPosts({ before, authorId }: { before?: string; authorId?: string } = {}): Promise<{
  posts: FeedPost[];
  nextBefore: string | null;
}> {
  await requireUser();
  const supabase = await createClient();
  let query = supabase
    .from("community_posts")
    .select("id, body, business_name, created_at, author_id, author:community_profiles!community_posts_author_id_fkey(name, headline, open_to_work)")
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (before) query = query.lt("created_at", before);
  if (authorId) query = query.eq("author_id", authorId);

  const { data, error } = await query;
  if (error) fail("posts", error);

  const posts = data
    // A post whose author blocked you (or you them) comes back without an author.
    .filter((row) => row.author)
    .slice(0, PAGE_SIZE)
    .map((row) => ({
      id: row.id,
      body: row.body,
      businessName: row.business_name,
      createdAt: row.created_at,
      authorId: row.author_id,
      authorName: row.author!.name,
      authorHeadline: row.author!.headline,
      authorOpenToWork: row.author!.open_to_work,
    }));
  const nextBefore = data.length > PAGE_SIZE ? data[PAGE_SIZE - 1].created_at : null;
  return { posts, nextBefore };
}

/** Keeps letters, digits and a few joiners so the text is safe inside a PostgREST filter. */
function cleanSearch(q: string): string {
  return q
    .replace(/[^\p{L}\p{N} '&+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/**
 * People in the community. A search matches name, headline and location, and
 * also schools, companies and roles in their education and work.
 */
export async function listPeople({ q = "", openToWork = false }: { q?: string; openToWork?: boolean } = {}): Promise<PersonCard[]> {
  await requireUser();
  const supabase = await createClient();
  const term = cleanSearch(q);

  let ids: string[] | null = null;
  if (term) {
    const pattern = `%${term}%`;
    const [direct, viaCredentials] = await Promise.all([
      supabase
        .from("community_profiles")
        .select("user_id")
        .or(`name.ilike.${pattern},headline.ilike.${pattern},location.ilike.${pattern}`)
        .limit(100),
      supabase
        .from("community_credentials")
        .select("user_id")
        .or(
          [
            `place.ilike.${pattern}`,
            `title.ilike.${pattern}`,
            // "MIT" also finds "Massachusetts Institute of Technology". Commas and
            // brackets would end the filter, so they become wildcards.
            ...expandSchoolQuery(term).map((name) => `place.ilike.%${name.replace(/[,()"\\]/g, "%")}%`),
          ].join(","),
        )
        .limit(200),
    ]);
    if (direct.error) fail("people", direct.error);
    if (viaCredentials.error) fail("people", viaCredentials.error);
    ids = [...new Set([...direct.data.map((r) => r.user_id), ...viaCredentials.data.map((r) => r.user_id)])];
    if (ids.length === 0) return [];
  }

  let query = supabase.from("community_profiles").select("*").order("updated_at", { ascending: false }).limit(60);
  if (ids) query = query.in("user_id", ids.slice(0, 100));
  if (openToWork) query = query.eq("open_to_work", true);
  const { data: people, error } = await query;
  if (error) fail("people", error);
  if (people.length === 0) return [];

  const { data: creds, error: credError } = await supabase
    .from("community_credentials")
    .select("*")
    .in(
      "user_id",
      people.map((p) => p.user_id),
    );
  if (credError) fail("people", credError);

  const byUser = new Map<string, Credential[]>();
  for (const c of creds) byUser.set(c.user_id, [...(byUser.get(c.user_id) ?? []), c]);
  return people.map((p) => ({ ...p, highlight: sortCredentials(byUser.get(p.user_id) ?? [])[0] ?? null }));
}

export async function isBlockedByMe(userId: string): Promise<boolean> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_blocks")
    .select("blocked_id")
    .eq("blocker_id", user.id)
    .eq("blocked_id", userId)
    .maybeSingle();
  if (error) fail("blocks", error);
  return Boolean(data);
}

export async function listBlockedPeople(): Promise<Array<{ id: string; name: string | null }>> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_blocks").select("blocked_id").eq("blocker_id", user.id);
  if (error) fail("blocks", error);
  if (data.length === 0) return [];
  // Their profile is hidden from you while blocked, so show the account name instead.
  const { data: names } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in(
      "id",
      data.map((b) => b.blocked_id),
    );
  const nameById = new Map((names ?? []).map((n) => [n.id, n.display_name]));
  return data.map((b) => ({ id: b.blocked_id, name: nameById.get(b.blocked_id) ?? null }));
}

export async function getInbox(): Promise<InboxRow[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("community_inbox");
  if (error) fail("messages", error);
  return data.map((r) => ({
    threadId: r.thread_id,
    otherId: r.other_id,
    otherName: r.other_name,
    otherHeadline: r.other_headline,
    lastMessage: r.last_message,
    lastMessageAt: r.last_message_at,
    lastFromMe: r.last_from_me,
    unread: r.unread,
  }));
}

/** Conversations with a message you haven't read; 0 if messaging isn't set up yet. */
export const countUnreadThreads = cache(async (): Promise<number> => {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("community_unread_count");
  if (error) {
    if (!NOT_INSTALLED.has(error.code ?? "")) console.error("[community] unread", error.code, error.message);
    return 0;
  }
  return data ?? 0;
});

export async function getThread(threadId: string): Promise<{
  threadId: string;
  otherId: string;
  other: Pick<CommunityProfile, "name" | "headline" | "accepts_messages"> | null;
  messages: ThreadMessage[];
} | null> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: thread, error } = await supabase.from("community_threads").select("id, user_low, user_high").eq("id", threadId).maybeSingle();
  if (error) fail("the conversation", error);
  if (!thread) return null;
  const otherId = thread.user_low === user.id ? thread.user_high : thread.user_low;

  const [other, messages, blocked] = await Promise.all([
    supabase.from("community_profiles").select("name, headline, accepts_messages").eq("user_id", otherId).maybeSingle(),
    supabase
      .from("community_messages")
      .select("id, body, created_at, sender_id")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: false })
      .limit(200),
    isBlockedByMe(otherId),
  ]);
  if (other.error) fail("the conversation", other.error);
  if (messages.error) fail("the conversation", messages.error);
  // Hidden while either of you has blocked the other.
  if (blocked) return null;

  return {
    threadId: thread.id,
    otherId,
    other: other.data,
    messages: messages.data
      .reverse()
      .map((m) => ({ id: m.id, body: m.body, createdAt: m.created_at, mine: m.sender_id === user.id })),
  };
}
