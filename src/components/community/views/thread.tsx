import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { dateTime, relativeTime } from "@/lib/format";
import { sendMessage } from "@/modules/community/actions";
import type { CommunityProfile, ThreadMessage } from "@/modules/community/queries";

export type ThreadViewProps = {
  thread: {
    threadId: string;
    otherId: string;
    other: Pick<CommunityProfile, "name" | "headline" | "accepts_messages"> | null;
    messages: ThreadMessage[];
  };
  /** Live pieces (read receipts, refresh) rendered inside the frame. */
  children?: React.ReactNode;
};

export function ThreadView({ thread, children }: ThreadViewProps) {
  const name = thread.other?.name ?? "Former member";

  return (
    <div className="flex min-h-[calc(100dvh-10rem)] flex-col">
      {children}

      <header className="flex items-center gap-3 border-b border-line pb-4">
        <Link href="/messages" aria-label="All messages" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-soft hover:bg-muted hover:text-ink">
          <Icon name="chevronLeft" className="h-5 w-5" />
        </Link>
        {thread.other ? (
          <Link href={`/community/u/${thread.otherId}`} className="flex min-w-0 items-center gap-3 rounded-xl pr-2 hover:bg-muted/60">
            <Avatar name={name} />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-ink">{name}</span>
              <span className="block truncate text-sm text-ink-soft">{thread.other.headline}</span>
            </span>
          </Link>
        ) : (
          <span className="flex min-w-0 items-center gap-3">
            <Avatar name={name} />
            <span className="font-semibold text-ink-soft">{name}</span>
          </span>
        )}
      </header>

      <ol className="flex-1 space-y-3 py-5" aria-label={`Conversation with ${name}`}>
        {thread.messages.map((m, i) => (
          <li
            key={m.id}
            id={i === thread.messages.length - 1 ? "latest" : undefined}
            className={cn("flex scroll-mt-24 flex-col", m.mine ? "items-end" : "items-start")}
          >
            <p
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-line sm:max-w-[70%]",
                m.mine ? "rounded-br-md bg-ink text-surface" : "rounded-bl-md border border-line bg-surface text-ink shadow-soft-sm",
              )}
            >
              {m.body}
            </p>
            <time dateTime={m.createdAt} title={dateTime(m.createdAt)} className="mt-1 px-1 text-[11px] text-ink-faint">
              {m.mine ? "You · " : ""}
              {relativeTime(m.createdAt)}
            </time>
          </li>
        ))}
      </ol>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-canvas/90 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-lg">
        {thread.other ? (
          <ActionForm action={sendMessage} className="space-y-2">
            <input type="hidden" name="to" value={thread.otherId} />
            <TextAreaField name="body" label={`Reply to ${name}`} rows={2} maxLength={2000} required placeholder="Write a message" />
            <div className="flex justify-end">
              <SubmitButton variant="signal" pendingLabel="Sending…">
                <Icon name="send" className="h-4 w-4" />
                Send
              </SubmitButton>
            </div>
          </ActionForm>
        ) : (
          <p className="py-2 text-center text-sm text-ink-soft">This person is no longer in the community, so you can&apos;t reply.</p>
        )}
      </div>
    </div>
  );
}

