import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { CommunityNotReady, ProfileCta, credentialSummary } from "@/components/community/parts";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendMessage } from "@/modules/community/actions";
import { communityAvailable, getCommunityProfile, getMyCommunityProfile } from "@/modules/community/queries";

export const metadata: Metadata = { title: "New message" };

async function NewMessage({ searchParams }: { searchParams: PageProps<"/messages/new">["searchParams"] }) {
  if (!(await communityAvailable())) return <CommunityNotReady />;
  const sp = await searchParams;
  const to = z.uuid().safeParse(sp.to);
  if (!to.success) notFound();

  const user = await requireUser();
  const toId = to.data.toLowerCase();
  if (toId === user.id) redirect("/community/profile");

  // Already talking? Carry on in that conversation.
  const supabase = await createClient();
  const [low, high] = [user.id, toId].sort();
  const { data: existing } = await supabase.from("community_threads").select("id").eq("user_low", low).eq("user_high", high).maybeSingle();
  if (existing) redirect(`/messages/${existing.id}#latest`);

  const [me, them] = await Promise.all([getMyCommunityProfile(), getCommunityProfile(toId)]);
  if (!them) notFound();
  const { profile, credentials } = them;
  const highlight = credentials[0];

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link href={`/community/u/${profile.user_id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card hover:bg-muted/40">
        <Avatar name={profile.name} size="lg" />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink">{profile.name}</span>
          <span className="block truncate text-sm text-ink-soft">{profile.headline}</span>
          {highlight ? <span className="mt-0.5 block truncate text-xs text-ink-faint">{credentialSummary(highlight)}</span> : null}
        </span>
      </Link>

      {!me ? (
        <ProfileCta />
      ) : !profile.accepts_messages ? (
        <p className="rounded-2xl border border-line bg-muted px-4 py-3 text-sm text-ink">
          {profile.name} isn&apos;t taking new messages right now.
        </p>
      ) : (
        <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <h1 className="text-2xl leading-tight">Message {profile.name.split(/\s+/)[0]}</h1>
          <p className="mt-1 text-sm text-ink-soft">Say who you are and why you&apos;re reaching out. Only the two of you can see this.</p>
          <ActionForm action={sendMessage} className="mt-4">
            <input type="hidden" name="to" value={profile.user_id} />
            <TextAreaField
              name="body"
              label="Your message"
              rows={5}
              maxLength={2000}
              required
              placeholder={`Hi ${profile.name.split(/\s+/)[0]}, I saw your post about…`}
            />
            <SubmitButton variant="signal" pendingLabel="Sending…">
              <Icon name="send" className="h-4 w-4" />
              Send message
            </SubmitButton>
          </ActionForm>
        </section>
      )}
    </div>
  );
}

export default function NewMessagePage({ searchParams }: PageProps<"/messages/new">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewMessage searchParams={searchParams} />
    </Suspense>
  );
}
