import type { Metadata } from "next";
import { Suspense } from "react";
import { CommunityNotReady } from "@/components/community/parts";
import { EditorView } from "@/components/community/views/editor";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { getMyDisplayName } from "@/modules/auth/queries";
import { communityAvailable, getCommunityProfile, getMyCommunityProfile, listBlockedPeople } from "@/modules/community/queries";

export const metadata: Metadata = { title: "My community profile" };

async function Editor({ searchParams }: { searchParams: PageProps<"/community/profile">["searchParams"] }) {
  if (!(await communityAvailable())) return <CommunityNotReady />;
  const user = await requireUser();
  const [me, displayName, blocked, sp] = await Promise.all([getMyCommunityProfile(), getMyDisplayName(), listBlockedPeople(), searchParams]);
  const full = me ? await getCommunityProfile(user.id) : null;
  const credentials = full?.credentials ?? [];

  return (
    <EditorView
      userId={user.id}
      me={me}
      displayName={displayName ?? null}
      credentials={credentials}
      blocked={blocked}
      welcome={Boolean(sp.welcome)}
    />
  );
}

export default function MyProfilePage({ searchParams }: PageProps<"/community/profile">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Editor searchParams={searchParams} />
    </Suspense>
  );
}
