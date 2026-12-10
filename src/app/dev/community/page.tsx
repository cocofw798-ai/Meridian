import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppNavView, UnreadBubble } from "@/components/community/app-nav";
import { CommunityTabsView } from "@/components/community/live";
import { CommunityNotReady } from "@/components/community/parts";
import { EditorView } from "@/components/community/views/editor";
import { FeedView } from "@/components/community/views/feed";
import { InboxView } from "@/components/community/views/inbox";
import { PeopleView } from "@/components/community/views/people";
import { ProfileView } from "@/components/community/views/profile";
import { ThreadView } from "@/components/community/views/thread";
import { CommunityLogo, Logo } from "@/components/logo";
import type { CommunityProfile, Credential, FeedPost, PersonCard } from "@/modules/community/queries";

const ME = "00000000-0000-4000-8000-0000000000a1";
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function profile(id: string, name: string, headline: string, extra: Partial<CommunityProfile> = {}): CommunityProfile {
  return {
    user_id: id,
    name,
    headline,
    about: null,
    location: null,
    website: null,
    open_to_work: false,
    accepts_messages: true,
    created_at: ago(5000),
    updated_at: ago(100),
    ...extra,
  };
}

function cred(userId: string, kind: "education" | "work", place: string, title: string, status: string, start: number | null, end: number | null): Credential {
  return { id: crypto.randomUUID(), user_id: userId, kind, place, title, status, start_year: start, end_year: end, created_at: ago(1000) };
}

function data() {
  const sam = profile(ME, "Sam Koster", "Owner at Koster Tiling · bathrooms and kitchens", {
    location: "Rotterdam",
    website: "https://kostertiling.example",
    about: "Twelve years of tiling. We do full bathrooms in three days, and we're always looking for a good plumber to team up with.",
  });
  const people: PersonCard[] = [
    {
      ...profile("00000000-0000-4000-8000-0000000000b2", "Priya Nair", "Electrician · solar and home batteries", { location: "Lisbon", open_to_work: true }),
      highlight: cred("b2", "education", "MIT", "BSc Electrical Engineering", "graduated", 2014, 2018),
    },
    {
      ...profile("00000000-0000-4000-8000-0000000000c3", "Tom Brandt", "Painter and decorator, Studio Brandt", { location: "Berlin" }),
      highlight: cred("c3", "work", "Studio Brandt Painting", "Owner", "current", 2016, null),
    },
    {
      ...profile("00000000-0000-4000-8000-0000000000d4", "Lena Ortiz", "Studying architecture, looking for a summer job", { location: "Porto", open_to_work: true }),
      highlight: cred("d4", "education", "University of Porto", "Architecture", "studying", 2023, null),
    },
    {
      ...profile("00000000-0000-4000-8000-0000000000e5", "Marcus Webb", "Plumber · 24h call-outs", { location: "Rotterdam", accepts_messages: false }),
      highlight: cred("e5", "education", "Albeda College", "Plumbing (MBO 3)", "did_not_finish", 2009, 2010),
    },
    { ...profile(ME, sam.name, sam.headline, { location: sam.location }), highlight: cred(ME, "work", "Koster Tiling", "Owner", "current", 2013, null) },
  ];
  const posts: FeedPost[] = [
    {
      id: "p1",
      body: "At Studio Brandt we just finished a 1930s townhouse: lime paint on every wall, no plastic paints anywhere.\n\nIf you renovate old houses and need a painter who won't trap moisture in your walls, say hi.",
      businessName: "Studio Brandt Painting",
      createdAt: ago(35),
      authorId: people[1].user_id,
      authorName: people[1].name,
      authorHeadline: people[1].headline,
      authorOpenToWork: false,
    },
    {
      id: "p2",
      body: "Graduated MIT in electrical engineering, now installing home batteries in Lisbon. Open to subcontracting work with roofers and electricians around Lisbon and Setúbal.",
      businessName: null,
      createdAt: ago(200),
      authorId: people[0].user_id,
      authorName: people[0].name,
      authorHeadline: people[0].headline,
      authorOpenToWork: true,
    },
    {
      id: "p3",
      body: "At Koster Tiling we do full bathrooms in three days. Looking for a plumber in Rotterdam to team up with on 2–3 jobs a month.",
      businessName: "Koster Tiling",
      createdAt: ago(60 * 26),
      authorId: ME,
      authorName: sam.name,
      authorHeadline: sam.headline,
      authorOpenToWork: false,
    },
  ];
  const credentials = [
    cred(ME, "work", "Koster Tiling", "Owner, tiler", "current", 2013, null),
    cred(ME, "work", "Van Dijk Bouw", "Apprentice tiler", "past", 2009, 2013),
    cred(ME, "education", "Albeda College", "Tiling (MBO 2)", "graduated", 2007, 2009),
  ];
  return { sam, people, posts, credentials };
}

/** Local design preview of the community screens. Never available in production. */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/community">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const view = typeof sp.view === "string" ? sp.view : "feed";
  const { sam, people, posts, credentials } = data();
  const priya = people[0];
  const orgs = [
    { id: "00000000-0000-4000-8000-000000000001", name: "Koster Tiling" },
    { id: "00000000-0000-4000-8000-000000000002", name: "Koster Bathrooms" },
  ];
  const pathname = view === "inbox" || view === "thread" ? "/messages" : view === "people" ? "/community/people" : view === "editor" ? "/community/profile" : "/community";

  let body;
  switch (view) {
    case "people":
      body = <PeopleView userId={ME} people={people} q="" openToWork={false} />;
      break;
    case "profile":
      body = <ProfileView userId={ME} profile={sam} credentials={credentials} posts={posts.filter((p) => p.authorId === ME)} />;
      break;
    case "other":
      body = (
        <ProfileView
          userId={ME}
          profile={{ ...priya, about: "Solar, batteries and heat pumps. I like jobs where the roof and the wiring get planned together." }}
          credentials={[priya.highlight!, cred("b2", "work", "SolarLis", "Installer, then lead electrician", "current", 2019, null)]}
          posts={posts.filter((p) => p.authorId === priya.user_id)}
        />
      );
      break;
    case "editor":
      body = <EditorView userId={ME} me={sam} displayName="Sam Koster" credentials={credentials} blocked={[]} />;
      break;
    case "new-profile":
      body = <EditorView userId={ME} me={null} displayName="Sam Koster" credentials={[]} blocked={[]} />;
      break;
    case "visitor":
      body = <FeedView userId={ME} me={null} orgs={orgs} posts={posts.filter((p) => p.authorId !== ME)} nextBefore={null} faces={people.slice(0, 4)} />;
      break;
    case "inbox":
      body = (
        <InboxView
          me
          threads={[
            { threadId: "t1", otherId: priya.user_id, otherName: priya.name, otherHeadline: priya.headline, lastMessage: "Yes! I'm free Thursday morning to look at the roof.", lastMessageAt: ago(4), lastFromMe: false, unread: true },
            { threadId: "t2", otherId: people[1].user_id, otherName: people[1].name, otherHeadline: people[1].headline, lastMessage: "Thanks, I'll send you the photos tonight.", lastMessageAt: ago(180), lastFromMe: true, unread: false },
            { threadId: "t3", otherId: "x", otherName: null, otherHeadline: null, lastMessage: "See you there.", lastMessageAt: ago(60 * 24 * 9), lastFromMe: false, unread: false },
          ]}
        />
      );
      break;
    case "thread":
      body = (
        <ThreadView
          thread={{
            threadId: "t1",
            otherId: priya.user_id,
            other: priya,
            messages: [
              { id: "m1", body: "Hi Priya, I saw your post. At Koster Tiling we're redoing a bathroom with underfloor heating in Lisbon next month. Could you do the electrics?", createdAt: ago(90), mine: true },
              { id: "m2", body: "Hi Sam! Happy to. Is it a new circuit or on the existing board?", createdAt: ago(60), mine: false },
              { id: "m3", body: "Existing board, but it's old. Could you look first?", createdAt: ago(30), mine: true },
              { id: "m4", body: "Yes! I'm free Thursday morning to look at the roof.", createdAt: ago(4), mine: false },
            ],
          }}
        />
      );
      break;
    case "not-ready":
      body = <CommunityNotReady />;
      break;
    default:
      body = <FeedView userId={ME} me={sam} orgs={orgs} posts={posts} nextBefore="x" faces={people.filter((p) => p.user_id !== ME).slice(0, 5)} />;
  }

  const messages = pathname === "/messages";
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 text-ink backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-4">
          <Link href="/dev/community" className="shrink-0">
            <span className="sm:hidden">
              <Logo markOnly />
            </span>
            <span className="hidden sm:inline">
              <Logo />
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-0.5">
            <AppNavView pathname={pathname} messagesBadge={<UnreadBubble count={1} />} />
          </div>
        </div>
      </header>
      {messages ? (
        <main className="mx-auto max-w-3xl px-4 pt-6 pb-16 md:pt-10">{body}</main>
      ) : (
        <>
          <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 pt-5 md:pt-8">
            <CommunityLogo className="hidden shrink-0 md:inline-flex" />
            <span aria-hidden className="hidden h-6 w-px bg-line md:block" />
            <CommunityTabsView pathname={pathname} />
          </div>
          <main className="mx-auto max-w-5xl px-4 pt-5 pb-16 md:pt-7">{body}</main>
        </>
      )}
    </>
  );
}

export default function CommunityPreview(props: PageProps<"/dev/community">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Preview searchParams={props.searchParams} />
    </Suspense>
  );
}
