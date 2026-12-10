import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/community/live";
import { CommunityNotReady } from "@/components/community/parts";
import { InboxView } from "@/components/community/views/inbox";
import { PageSkeleton } from "@/components/ui/skeleton";
import { communityAvailable, getInbox, getMyCommunityProfile } from "@/modules/community/queries";

export const metadata: Metadata = { title: "Messages" };

async function Inbox() {
  await connection();
  if (!(await communityAvailable())) return <CommunityNotReady />;
  const [me, threads] = await Promise.all([getMyCommunityProfile(), getInbox()]);

  return (
    <>
      <AutoRefresh seconds={20} />
      <InboxView me={Boolean(me)} threads={threads} />
    </>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inbox />
    </Suspense>
  );
}
