import { cn } from "@/lib/cn";

export type ThreadMessage = { author: "customer" | "business"; body: string; createdAt: string };

function when(iso: string, timeZone?: string, locale = "en") {
  return new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timeZone ?? "UTC" });
}

/**
 * The conversation on a quote. `viewer` decides which side is "you": the
 * customer on the quote link, the business in the app.
 */
export function MessageThread({
  messages,
  viewer,
  businessName,
  customerName,
  timeZone,
  locale,
  youLabel = "You",
}: {
  messages: ThreadMessage[];
  viewer: "customer" | "business";
  businessName: string;
  customerName: string;
  timeZone?: string;
  /** Intl locale for the times, on pages in the customer's language. */
  locale?: string;
  youLabel?: string;
}) {
  if (!messages.length) return null;
  return (
    <ol className="space-y-3">
      {messages.map((m, i) => {
        const mine = m.author === viewer;
        const who = mine ? youLabel : m.author === "business" ? businessName : customerName;
        return (
          <li key={i} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
            <p
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words",
                mine ? "rounded-br-md bg-ink text-surface" : "rounded-bl-md bg-muted text-ink",
              )}
            >
              {m.body}
            </p>
            <p className="mt-1 px-1 text-xs text-ink-faint">
              {who} · {when(m.createdAt, timeZone, locale)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
