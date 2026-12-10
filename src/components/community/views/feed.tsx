import Link from "next/link";
import { OpenToWorkBadge, PostCard, ProfileCta, credentialSummary } from "@/components/community/parts";
import { Icon } from "@/components/icons";
import { CommunityMark } from "@/components/logo";
import { ActionForm, SelectField, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createPost } from "@/modules/community/actions";
import type { CommunityProfile, FeedPost, PersonCard } from "@/modules/community/queries";

export type FeedViewProps = {
  userId: string;
  me: CommunityProfile | null;
  orgs: Array<{ id: string; name: string }>;
  posts: FeedPost[];
  nextBefore: string | null;
  faces: PersonCard[];
  before?: string;
  reported?: boolean;
  blocked?: boolean;
};

function Composer({ orgs }: { orgs: Array<{ id: string; name: string }> }) {
  const options = [{ value: "", label: "Just me" }, ...orgs.map((o) => ({ value: o.id, label: `At ${o.name}` }))];
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <ActionForm action={createPost} hideSuccess>
        <TextAreaField
          name="body"
          label="Share what you do"
          rows={3}
          maxLength={2000}
          required
          placeholder={orgs[0] ? `At ${orgs[0].name} we… (a job you just finished, what you're looking for, who you'd like to meet)` : "What are you working on? What are you looking for?"}
        />
        <div className="flex flex-wrap items-end gap-3">
          {orgs.length > 0 ? (
            <div className="min-w-48 flex-1">
              <SelectField name="organizationId" label="Posting as" options={options} defaultValue={orgs[0]?.id ?? ""} />
            </div>
          ) : (
            <input type="hidden" name="organizationId" value="" />
          )}
          <SubmitButton variant="signal" pendingLabel="Posting…" className="ml-auto">
            <Icon name="send" className="h-4 w-4" />
            Post
          </SubmitButton>
        </div>
      </ActionForm>
    </section>
  );
}

export function FeedView({ userId, me, orgs, posts, nextBefore, faces, before: validBefore, reported, blocked }: FeedViewProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <header className="hero-panel animate-enter relative overflow-hidden rounded-3xl bg-chrome p-6 text-chrome-ink shadow-glow sm:p-8">
          <div aria-hidden className="grid-lines absolute inset-0" />
          <div aria-hidden className="aurora -right-24 -bottom-40 h-72 w-[520px] opacity-60" />
          <div className="relative flex items-center gap-6">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2.5 text-xs font-medium tracking-[0.14em] text-chrome-soft uppercase">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[.06] ring-1 ring-white/10 sm:hidden">
                  <CommunityMark animated className="h-5 w-5" />
                </span>
                Meridian Community
              </p>
              <h1 className="mt-4 text-[32px] leading-[1.04] sm:text-5xl">
                Meet the people <span className="text-glow">behind the work.</span>
              </h1>
              <p className="mt-3 max-w-md text-sm text-chrome-soft sm:text-[15px]">
                Say what you and your business do, find people by trade or school, and message them directly.
              </p>
            </div>
            <span aria-hidden className="hidden h-32 w-32 shrink-0 place-items-center rounded-[30px] bg-white/[.04] ring-1 ring-white/10 sm:grid">
              <CommunityMark animated className="h-20 w-20" />
            </span>
          </div>
        </header>

        {reported ? <Alert tone="success">Thanks. That post is hidden for you, and we&apos;ll review it.</Alert> : null}
        {blocked ? <Alert tone="success">Blocked. You won&apos;t see each other here or in messages.</Alert> : null}

        {validBefore ? null : me ? <Composer orgs={orgs} /> : <div className="lg:hidden"><ProfileCta /></div>}

        {posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/20">
            <EmptyState
              icon="community"
              title={validBefore ? "That's everything." : "No posts yet."}
              description={validBefore ? "You've reached the first post." : "Be the first: say what you do and who you'd like to meet."}
            />
          </div>
        ) : (
          <ul className="space-y-4">
            {posts.map((post) => (
              <li key={post.id}>
                <PostCard post={post} me={userId} />
              </li>
            ))}
          </ul>
        )}

        {nextBefore ? (
          <div className="flex justify-center pt-2">
            <ButtonLink href={`/community?before=${encodeURIComponent(nextBefore)}`} variant="secondary">
              Older posts
            </ButtonLink>
          </div>
        ) : null}
        {validBefore ? (
          <div className="flex justify-center">
            <Link href="/community" className="text-sm font-medium text-ink-soft hover:text-ink">
              Back to the newest
            </Link>
          </div>
        ) : null}
      </div>

      <aside className="space-y-4">
        {me ? (
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center gap-3">
              <Avatar name={me.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{me.name}</p>
                <p className="line-clamp-2 text-sm text-ink-soft">{me.headline}</p>
              </div>
            </div>
            {me.open_to_work ? (
              <div className="mt-3">
                <OpenToWorkBadge />
              </div>
            ) : null}
            <div className="mt-4 flex gap-2">
              <ButtonLink href={`/community/u/${me.user_id}`} variant="secondary" size="sm">
                View profile
              </ButtonLink>
              <ButtonLink href="/community/profile" variant="ghost" size="sm">
                Edit
              </ButtonLink>
            </div>
          </section>
        ) : (
          <div className="hidden lg:block">
            <ProfileCta compact />
          </div>
        )}

        <section className="rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 className="text-[15px] font-semibold">New faces</h2>
            <Link href="/community/people" className="text-sm font-medium text-ink-soft hover:text-ink">
              See all
            </Link>
          </div>
          {faces.length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-soft">No one else yet. Invite someone you work with.</p>
          ) : (
            <ul className="divide-y divide-line">
              {faces.map((p) => (
                <li key={p.user_id}>
                  <Link href={`/community/u/${p.user_id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60">
                    <Avatar name={p.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{p.name}</span>
                      <span className="block truncate text-xs text-ink-soft">
                        {p.highlight ? credentialSummary(p.highlight) : p.headline}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="px-1 text-xs leading-relaxed text-ink-faint">
          Only people signed in to Meridian can see the community. Education and work are self-reported.{" "}
          <Link href="/terms#community" className="underline hover:text-ink-soft">
            Community rules
          </Link>
        </p>
      </aside>
    </div>
  );
}
