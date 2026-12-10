import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { AutoRefresh, MarkRead } from "@/components/community/live";
import { CommunityNotReady } from "@/components/community/parts";
import { ThreadView } from "@/components/community/views/thread";
import { PageSkeleton } from "@/components/ui/skeleton";
import { communityAvailable, getThread } from "@/modules/community/queries";

export const metadata: Metadata = { title: "Conversation" };

async function Conversation({ params }: { params: PageProps<"/messages/[threadId]">["params"] }) {
  await connection();
  if (!(await communityAvailable())) return <CommunityNotReady />;
  const { threadId } = await params;
  const id = z.uuid().safeParse(threadId);
  if (!id.success) notFound();
  const thread = await getThread(id.data);
  if (!thread) notFound();

  const last = thread.messages.at(-1) ?? null;
  return (
    <ThreadView thread={thread}>
      <MarkRead threadId={thread.threadId} lastMessageId={last?.id ?? null} />
      <AutoRefresh />
    </ThreadView>
  );
}

export default function ConversationPage({ params }: PageProps<"/messages/[threadId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Conversation params={params} />
    </Suspense>
  );
}
