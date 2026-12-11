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
  "the free plan includes 10 quotes a month",
  "the free plan includes 10 invoices a month",
  "the free plan is for one person: upgrade to add your team",
  "pro includes 3 people: move to team for up to 15",
  "team includes 15 people",
  "assigning leads is part of team",
  "assign the lead to someone in this business",
  "repeat invoices are part of pro",
  "a business can repeat up to 100 invoices",
  "choose a date in the next year",
  "this invoice has payments: remove them first",
  "payments can only be recorded on a sent, unpaid invoice",
  "that is more than what is still owed",
  "a payment date cannot be in the future",
  "choose a payment date in the last ten years",
  "payments on this invoice can no longer be changed",
  "that status is not available for this document",
  "credit notes are for sent invoices",
  "that is more than what is left to credit on this invoice",
  "this invoice has been credited in full",
  "this invoice has credit notes: void them first",
  "an expense date cannot be in the future",
  "choose an expense date in the last ten years",
  "give two or three options a name of up to 60 characters",
  "you can keep up to 50 templates: delete one first",
  "a quote or invoice can have up to 8 photos",
];

/** Where to go next when a plan limit is hit. */
const PLAN_HINTS: Record<string, string> = {
  "the free plan includes 10 quotes a month": " Pro has no limit: see Settings, then Plan.",
  "the free plan includes 10 invoices a month": " Pro has no limit: see Settings, then Plan.",
  "the free plan is for one person: upgrade to add your team": " See Settings, then Plan.",
  "pro includes 3 people: move to team for up to 15": " See Settings, then Plan.",
};

export function friendlyDbError(error: PostgrestLikeError, fallback = "Something went wrong. Please try again."): string {
  const msg = error?.message?.toLowerCase() ?? "";
  const known = SAFE_MESSAGES.find((m) => msg.startsWith(m));
  if (known) return known.charAt(0).toUpperCase() + known.slice(1) + "." + (PLAN_HINTS[known] ?? "");
  if (msg.startsWith("invalid timezone")) return "Please choose a valid timezone.";
  if (error?.code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) {
    return "You don't have permission to do that.";
  }
  if (error?.code === "23514") return "Some of the values are not valid.";
  if (error) console.error("[db]", error.code, error.message);
  return fallback;
}
