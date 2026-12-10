import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { CommunityNotReady } from "@/components/community/parts";
import { ProfileView } from "@/components/community/views/profile";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { unblockPerson } from "@/modules/community/actions";
import { communityAvailable, getCommunityProfile, isBlockedByMe, listPosts } from "@/modules/community/queries";

export const metadata: Metadata = { title: "Profile" };

async function Profile({ params, searchParams }: PageProps<"/community/u/[userId]">) {
  await connection();
  if (!(await communityAvailable())) return <CommunityNotReady />;
  const { userId } = await params;
  const id = z.uuid().safeParse(userId);
  if (!id.success) notFound();

  const user = await requireUser();
  const mine = id.data === user.id;
  const [found, blocked, { posts }] = await Promise.all([
    getCommunityProfile(id.data),
    mine ? Promise.resolve(false) : isBlockedByMe(id.data),
    listPosts({ authorId: id.data }),
  ]);
  const sp = await searchParams;

  if (!found) {
    if (blocked) {
      return (
        <div className="mx-auto max-w-lg rounded-2xl border border-line bg-surface p-6 text-center shadow-card">
          <p className="font-semibold">You blocked this person.</p>
          <p className="mt-1 text-sm text-ink-soft">Unblock them to see their profile and messages again.</p>
          <ActionForm action={unblockPerson} className="mt-4 flex justify-center">
            <input type="hidden" name="userId" value={id.data} />
            <input type="hidden" name="next" value={`/community/u/${id.data}`} />
            <SubmitButton variant="secondary" pendingLabel="Unblocking…">
              Unblock
            </SubmitButton>
          </ActionForm>
        </div>
      );
    }
    notFound();
  }

  return <ProfileView userId={user.id} profile={found.profile} credentials={found.credentials} posts={posts} reported={Boolean(sp.reported)} />;
}

export default function ProfilePage(props: PageProps<"/community/u/[userId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Profile {...props} />
    </Suspense>
  );
}
