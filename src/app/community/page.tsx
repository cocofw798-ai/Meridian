import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CommunityNotReady } from "@/components/community/parts";
import { FeedView } from "@/components/community/views/feed";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { communityAvailable, getMyCommunityProfile, listPeople, listPosts } from "@/modules/community/queries";
import { listMyOrganizations } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Community" };

type Search = PageProps<"/community">["searchParams"];

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

async function Feed({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!(await communityAvailable())) return <CommunityNotReady />;

  const sp = await searchParams;
  const before = one(sp.before);
  const validBefore = before && !Number.isNaN(Date.parse(before)) ? before : undefined;

  const [user, me, { posts, nextBefore }, people, orgs] = await Promise.all([
    requireUser(),
    getMyCommunityProfile(),
    listPosts({ before: validBefore }),
    listPeople(),
    listMyOrganizations(),
  ]);
  const faces = people.filter((p) => p.user_id !== user.id).slice(0, 5);

  return (
    <FeedView
      userId={user.id}
      me={me}
      orgs={orgs}
      posts={posts}
      nextBefore={nextBefore}
      faces={faces}
      before={validBefore}
      reported={Boolean(sp.reported)}
      blocked={Boolean(sp.blocked)}
    />
  );
}

export default function CommunityPage({ searchParams }: PageProps<"/community">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Feed searchParams={searchParams} />
    </Suspense>
  );
}
