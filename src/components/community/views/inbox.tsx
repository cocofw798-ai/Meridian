import Link from "next/link";
import { ProfileCta } from "@/components/community/parts";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import type { InboxRow } from "@/modules/community/queries";

export function InboxView({ me, threads }: { me: boolean; threads: InboxRow[] }) {
  return (
    <>
      <header className="animate-enter flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[34px] leading-[1.04] sm:text-5xl">Messages.</h1>
          <p className="mt-2 text-[15px] text-ink-soft">Private conversations with people in the community.</p>
        </div>
        <ButtonLink href="/community/people" variant="secondary">
          Find people
        </ButtonLink>
      </header>

      {!me ? (
        <div className="mt-6">
          <ProfileCta />
        </div>
      ) : null}

      {threads.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20">
          <EmptyState
            icon="message"
            title="No conversations yet."
            description="Open someone's profile or post and tap Message. Say who you are and why you're reaching out."
          />
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {threads.map((t) => {
            const name = t.otherName ?? "Former member";
            return (
              <li key={t.threadId}>
                <Link href={`/messages/${t.threadId}#latest`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
                  <span className="relative">
                    <Avatar name={name} />
                    {t.unread ? <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-brand-500 ring-2 ring-surface" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={cn("truncate text-ink", t.unread ? "font-bold" : "font-semibold")}>{name}</span>
                      <time dateTime={t.lastMessageAt} className="ml-auto shrink-0 text-xs text-ink-faint">
                        {relativeTime(t.lastMessageAt)}
                      </time>
                    </span>
                    <span className={cn("block truncate text-sm", t.unread ? "font-medium text-ink" : "text-ink-soft")}>
                      {t.lastFromMe ? "You: " : ""}
                      {t.lastMessage}
                    </span>
                  </span>
                  {t.unread ? <span className="sr-only">Unread</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

