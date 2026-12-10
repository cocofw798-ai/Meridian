import "server-only";

type PostgrestLikeError = { code?: string; message?: string } | null | undefined;

/**
 * Messages raised deliberately by our database functions. These are safe to
 * show to the user. Anything else is replaced with a generic message so that
 * internal details never reach the browser.
 */
const SAFE_MESSAGES = [
  "not authenticated",
  "insufficient permissions",
  "you cannot change your own role",
  "an organization must keep at least one owner",
  "membership not found",
  "invitation not found",
  "ownership cannot be granted by invitation",
  "admins can only invite members and viewers",
  "this person is already a member",
  "invalid invitation",
  "invitation has already been used",
  "invitation has been revoked",
  "invitation has expired",
  "this invitation was sent to a different email address",
  "verify your email address before accepting invitations",
  "you are already a member of this organization",
  "organization limit reached",
  "lead not found",
  "quote is locked: move it back to draft to edit it",
  "a price list can have at most 200 items",
  "add at least one line before sending",
  "a quote can have at most 100 lines",
  "quote not found",
  "invoice is locked: move it back to draft to edit it",
  "a void invoice cannot be changed",
  "only a sent invoice can go back to draft",
  "send the invoice first, or delete the draft",
  "an invoice can have at most 100 lines",
  "example data can only be added to an empty organization",
  "you cannot message yourself",
  "messages are 1 to 2000 characters",
  "create your community profile first",
  "this person has left the community",
  "you can't message this person",
  "this person isn't taking new messages",
  "slow down: you can post 10 times a day",
  "slow down: you can start 20 conversations a day",
  "slow down: too many messages in the last hour",
  "you can add up to 20 entries",
];

export function friendlyDbError(error: PostgrestLikeError, fallback = "Something went wrong. Please try again."): string {
  const msg = error?.message?.toLowerCase() ?? "";
  const known = SAFE_MESSAGES.find((m) => msg.startsWith(m));
  if (known) return known.charAt(0).toUpperCase() + known.slice(1) + ".";
  if (msg.startsWith("invalid timezone")) return "Please choose a valid timezone.";
  if (error?.code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) {
    return "You don't have permission to do that.";
  }
  if (error?.code === "23514") return "Some of the values are not valid.";
  if (error) console.error("[db]", error.code, error.message);
  return fallback;
}
