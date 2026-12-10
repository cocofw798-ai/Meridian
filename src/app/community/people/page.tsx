import type { Metadata } from "next";
import { Suspense } from "react";
import { CommunityNotReady } from "@/components/community/parts";
import { PeopleView } from "@/components/community/views/people";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { communityAvailable, listPeople } from "@/modules/community/queries";

export const metadata: Metadata = { title: "People" };

async function People({ searchParams }: { searchParams: PageProps<"/community/people">["searchParams"] }) {
  if (!(await communityAvailable())) return <CommunityNotReady />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const openToWork = sp.open === "1";
  const [user, people] = await Promise.all([requireUser(), listPeople({ q, openToWork })]);

  return <PeopleView userId={user.id} people={people} q={q} openToWork={openToWork} />;
}

export default function PeoplePage({ searchParams }: PageProps<"/community/people">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <People searchParams={searchParams} />
    </Suspense>
  );
}
