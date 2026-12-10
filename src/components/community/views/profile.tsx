import { CredentialRow, OpenToWorkBadge, PostCard } from "@/components/community/parts";
import { Icon } from "@/components/icons";
import { ActionForm, SelectField, SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { blockPerson, reportPerson } from "@/modules/community/actions";
import type { CommunityProfile, Credential, FeedPost } from "@/modules/community/queries";
import { REPORT_REASONS } from "@/modules/community/schema";

const REASON_OPTIONS = Object.entries(REPORT_REASONS).map(([value, label]) => ({ value, label }));

function Section({ title, icon, items, empty }: { title: string; icon: "graduation" | "briefcase"; items: Credential[]; empty: string }) {
  return (
    <section className="rounded-2xl border border-line bg-surface shadow-card">
      <h2 className="flex items-center gap-2 border-b border-line px-5 py-3.5 text-[15px] font-semibold">
        <Icon name={icon} className="h-[18px] w-[18px] text-ink-soft" />
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="divide-y divide-line px-5">
          {items.map((c) => (
            <CredentialRow key={c.id} credential={c} />
          ))}
        </ul>
      )}
    </section>
  );
}

function websiteLabel(url: string) {
  try {
    const u = new URL(url);
    return (u.host + (u.pathname === "/" ? "" : u.pathname)).replace(/^www\./, "");
  } catch {
    return url;
  }
}

export type ProfileViewProps = {
  userId: string;
  profile: CommunityProfile;
  credentials: Credential[];
  posts: FeedPost[];
  reported?: boolean;
};

export function ProfileView({ userId, profile, credentials, posts, reported }: ProfileViewProps) {
  const mine = profile.user_id === userId;
  const education = credentials.filter((c) => c.kind === "education");
  const work = credentials.filter((c) => c.kind === "work");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        {reported ? <Alert tone="success">Thanks for telling us. We&apos;ll take a look.</Alert> : null}

        <section className="animate-enter overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          <div aria-hidden className="hero-panel relative h-24 overflow-hidden bg-chrome sm:h-28">
            <div className="grid-lines absolute inset-0" />
            <div className="aurora -right-24 -bottom-40 h-72 w-[520px] opacity-70" />
          </div>
          <div className="px-5 pb-5 sm:px-7 sm:pb-7">
            <div className="relative -mt-8 flex items-end justify-between gap-3">
              <span className="rounded-full ring-4 ring-surface">
                <Avatar name={profile.name} size="lg" />
              </span>
              <div className="flex gap-2 pt-10">
                {mine ? (
                  <ButtonLink href="/community/profile" variant="secondary" size="sm">
                    <Icon name="pencil" className="h-4 w-4" />
                    Edit profile
                  </ButtonLink>
                ) : profile.accepts_messages ? (
                  <ButtonLink href={`/messages/new?to=${profile.user_id}`} variant="signal" size="sm">
                    <Icon name="message" className="h-4 w-4" />
                    Message
                  </ButtonLink>
                ) : null}
              </div>
            </div>
            <h1 className="mt-3 text-[30px] leading-[1.05] sm:text-4xl">{profile.name}</h1>
            <p className="mt-1.5 text-[15px] text-ink">{profile.headline}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-soft">
              {profile.open_to_work ? <OpenToWorkBadge /> : null}
              {profile.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="mapPin" className="h-4 w-4 text-ink-faint" />
                  {profile.location}
                </span>
              ) : null}
              {profile.website ? (
                <a href={profile.website} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-1.5 font-medium text-ink hover:underline">
                  <Icon name="link" className="h-4 w-4 text-ink-faint" />
                  {websiteLabel(profile.website)}
                </a>
              ) : null}
            </div>
            {!mine && !profile.accepts_messages ? (
              <p className="mt-3 text-sm text-ink-soft">Not taking new messages right now.</p>
            ) : null}
            {profile.about ? <p className="mt-5 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink">{profile.about}</p> : null}
          </div>
        </section>

        <div>
          <h2 className="mb-3 text-lg font-semibold">Posts</h2>
          {posts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ink/20 px-5 py-6 text-center text-sm text-ink-soft">
              {mine ? "You haven't posted yet." : "No posts yet."}
            </p>
          ) : (
            <ul className="space-y-4">
              {posts.map((post) => (
                <li key={post.id}>
                  <PostCard post={post} me={userId} next={`/community/u/${profile.user_id}`} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <aside className="space-y-4">
        <Section title="Work" icon="briefcase" items={work} empty={mine ? "Add where you work or have worked." : "Nothing added yet."} />
        <Section title="Education" icon="graduation" items={education} empty={mine ? "Add where you studied." : "Nothing added yet."} />
        <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-ink-faint">
          <Icon name="shield" className="mt-px h-4 w-4 shrink-0" />
          Education and work are written by the person themselves. Meridian doesn&apos;t check them, so ask before you rely on them.
        </p>

        {mine ? null : (
          <section className="space-y-1 rounded-2xl border border-line bg-surface p-3 shadow-card">
            <details className="group">
              <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm text-ink-soft hover:bg-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <Icon name="flag" className="h-4 w-4" />
                Report {profile.name}
              </summary>
              <ActionForm action={reportPerson} className="mt-2 space-y-3 rounded-xl bg-muted/60 p-3">
                <input type="hidden" name="userId" value={profile.user_id} />
                <SelectField name="reason" label="What's wrong?" options={REASON_OPTIONS} />
                <SubmitButton variant="danger" size="sm" pendingLabel="Reporting…">
                  Send report
                </SubmitButton>
              </ActionForm>
            </details>
            <Confirm label={`Block ${profile.name}`}>
              <ActionForm action={blockPerson} className="space-y-2 rounded-xl bg-muted/60 p-3">
                <input type="hidden" name="userId" value={profile.user_id} />
                <p className="text-sm text-ink-soft">You won&apos;t see each other&apos;s profiles, posts or messages. You can undo this later.</p>
                <SubmitButton variant="danger" size="sm" pendingLabel="Blocking…">
                  Block
                </SubmitButton>
              </ActionForm>
            </Confirm>
          </section>
        )}
      </aside>
    </div>
  );
}

