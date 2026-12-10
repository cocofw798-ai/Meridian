import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, SelectField, SubmitButton } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { relativeTime } from "@/lib/format";
import { deletePost, reportPost } from "@/modules/community/actions";
import type { Credential, FeedPost, PersonCard as Person } from "@/modules/community/queries";
import { EDUCATION_STATUSES, REPORT_REASONS, WORK_STATUSES } from "@/modules/community/schema";

const REASON_OPTIONS = Object.entries(REPORT_REASONS).map(([value, label]) => ({ value, label }));

/** Shown until the community migration has been applied. */
export function CommunityNotReady() {
  return (
    <div className="hero-panel relative overflow-hidden rounded-3xl bg-chrome p-8 text-chrome-ink shadow-glow sm:p-10">
      <div aria-hidden className="grid-lines absolute inset-0" />
      <div aria-hidden className="aurora -right-24 -bottom-40 h-72 w-[520px] opacity-60" />
      <div className="relative">
        <p className="font-mono text-xs tracking-[0.2em] text-chrome-soft uppercase">Community</p>
        <h1 className="mt-2 text-3xl leading-[1.05] sm:text-5xl">Almost ready.</h1>
        <p className="mt-3 max-w-lg text-chrome-soft">
          The community needs one database update before it opens. Once it&apos;s applied, this page fills itself in.
        </p>
      </div>
    </div>
  );
}

export function OpenToWorkBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-200 ring-inset">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-500" />
      Open to work
    </span>
  );
}

function years(c: Credential): string | null {
  const ongoing = c.status === "current" || c.status === "studying";
  if (c.start_year && c.end_year) return c.start_year === c.end_year ? String(c.end_year) : `${c.start_year}–${c.end_year}`;
  if (c.start_year) return ongoing ? `${c.start_year}–now` : `From ${c.start_year}`;
  if (c.end_year) return String(c.end_year);
  return null;
}

export function statusLabel(c: Credential): string {
  if (c.kind === "education") return EDUCATION_STATUSES[c.status as keyof typeof EDUCATION_STATUSES] ?? c.status;
  return WORK_STATUSES[c.status as keyof typeof WORK_STATUSES] ?? c.status;
}

/** One line for cards: "Studying Computer Science at MIT". */
export function credentialSummary(c: Credential): string {
  if (c.kind === "work") return c.status === "current" ? `${c.title} at ${c.place}` : `Was ${c.title} at ${c.place}`;
  if (c.status === "studying") return `Studying ${c.title} at ${c.place}`;
  if (c.status === "graduated") return `${c.title}, ${c.place}`;
  return `Studied ${c.title} at ${c.place}`;
}

export function CredentialRow({ credential, action }: { credential: Credential; action?: React.ReactNode }) {
  const span = years(credential);
  return (
    <li className="flex items-start gap-3 py-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-ink-soft">
        <Icon name={credential.kind === "education" ? "graduation" : "briefcase"} className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{credential.place}</p>
        <p className="text-sm text-ink">{credential.title}</p>
        <p className="mt-0.5 text-xs text-ink-soft">
          {statusLabel(credential)}
          {span ? ` · ${span}` : ""}
        </p>
      </div>
      {action}
    </li>
  );
}

export function PostCard({ post, me, next = "/community" }: { post: FeedPost; me: string; next?: string }) {
  const mine = post.authorId === me;
  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <header className="flex items-start gap-3">
        <Link href={`/community/u/${post.authorId}`} className="shrink-0" aria-hidden tabIndex={-1}>
          <Avatar name={post.authorName} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/community/u/${post.authorId}`} className="font-semibold text-ink hover:underline">
              {post.authorName}
            </Link>
            {post.authorOpenToWork ? <OpenToWorkBadge /> : null}
          </p>
          <p className="truncate text-sm text-ink-soft">{post.authorHeadline}</p>
        </div>
        <time dateTime={post.createdAt} className="shrink-0 pt-0.5 text-xs text-ink-faint">
          {relativeTime(post.createdAt)}
        </time>
      </header>

      {post.businessName ? (
        <p className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-ink">
          <Icon name="building" className="h-3.5 w-3.5 text-ink-soft" />
          <span className="truncate">At {post.businessName}</span>
        </p>
      ) : null}

      <p className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink">{post.body}</p>

      <footer className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {mine ? (
          <Confirm label="Delete post">
            <ActionForm action={deletePost} className="space-y-2">
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="next" value={next} />
              <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…">
                Yes, delete it
              </SubmitButton>
            </ActionForm>
          </Confirm>
        ) : (
          <>
            <ButtonLink href={`/messages/new?to=${post.authorId}`} variant="secondary" size="sm">
              <Icon name="message" className="h-4 w-4" />
              Message
            </ButtonLink>
            <details className="group ml-auto open:ml-0 open:basis-full">
              <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-xl px-3 text-sm text-ink-soft hover:bg-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <Icon name="flag" className="h-4 w-4" />
                Report
              </summary>
              <ActionForm action={reportPost} className="mt-2 space-y-3 rounded-xl bg-muted/60 p-3">
                <input type="hidden" name="postId" value={post.id} />
                <input type="hidden" name="next" value={next} />
                <SelectField name="reason" label="What's wrong with it?" options={REASON_OPTIONS} />
                <p className="text-xs text-ink-soft">The post disappears for you straight away, and we review reports.</p>
                <SubmitButton variant="danger" size="sm" pendingLabel="Reporting…">
                  Report post
                </SubmitButton>
              </ActionForm>
            </details>
          </>
        )}
      </footer>
    </article>
  );
}

export function PersonTile({ person, me }: { person: Person; me: string }) {
  return (
    <article className="lift flex h-full flex-col rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <Link href={`/community/u/${person.user_id}`} className="flex items-start gap-3">
        <Avatar name={person.name} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{person.name}</p>
          <p className="line-clamp-2 text-sm text-ink-soft">{person.headline}</p>
        </div>
      </Link>
      <div className="mt-3 flex-1 space-y-1.5 text-sm text-ink">
        {person.highlight ? (
          <p className="flex items-start gap-2">
            <Icon name={person.highlight.kind === "education" ? "graduation" : "briefcase"} className="mt-0.5 h-4 w-4 text-ink-faint" />
            <span className="min-w-0">{credentialSummary(person.highlight)}</span>
          </p>
        ) : null}
        {person.location ? (
          <p className="flex items-center gap-2 text-ink-soft">
            <Icon name="mapPin" className="h-4 w-4 text-ink-faint" />
            <span className="truncate">{person.location}</span>
          </p>
        ) : null}
      </div>
      <div className="mt-4 flex items-center gap-2">
        {person.open_to_work ? <OpenToWorkBadge /> : null}
        <span className="ml-auto" />
        {person.user_id === me ? (
          <ButtonLink href="/community/profile" variant="ghost" size="sm">
            Edit
          </ButtonLink>
        ) : person.accepts_messages ? (
          <ButtonLink href={`/messages/new?to=${person.user_id}`} variant="secondary" size="sm">
            <Icon name="message" className="h-4 w-4" />
            Message
          </ButtonLink>
        ) : null}
      </div>
    </article>
  );
}

/** Invitation to make a profile, for people who are only looking around. */
export function ProfileCta({ compact }: { compact?: boolean }) {
  return (
    <div className="hero-panel relative overflow-hidden rounded-3xl bg-chrome p-6 text-chrome-ink shadow-glow sm:p-7">
      <div aria-hidden className="grid-lines absolute inset-0" />
      <div aria-hidden className="aurora -right-24 -bottom-40 h-72 w-[520px] opacity-60" />
      <div className="relative">
        <p className="font-mono text-xs tracking-[0.2em] text-chrome-soft uppercase">Your profile</p>
        <p className={compact ? "mt-2 text-xl leading-tight font-semibold" : "mt-2 text-2xl leading-tight font-semibold sm:text-3xl"}>
          Say what you do. Get found.
        </p>
        <p className="mt-2 text-sm text-chrome-soft">
          Add a headline, where you studied and where you&apos;ve worked. Then post and message people. Takes a minute.
        </p>
        <ButtonLink href="/community/profile" variant="onDark" className="mt-5">
          Create my profile
          <Icon name="arrowRight" className="h-4 w-4" />
        </ButtonLink>
      </div>
    </div>
  );
}
