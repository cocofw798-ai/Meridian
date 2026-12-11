import { T } from "@/components/i18n/lang-provider";
import { getPlanInfo } from "@/modules/billing/queries";
import { UpgradeNote } from "./upgrade-note";

/**
 * Shown above "New quote", "New invoice" and the team list on Free: a quiet
 * count as the monthly allowance runs low, and a way to upgrade once it's used.
 */
export async function PlanUsageNotice({ orgId, kind }: { orgId: string; kind: "quote" | "invoice" | "people" }) {
  const info = await getPlanInfo(orgId);
  if (!info.ready) return null;

  if (kind === "people") {
    if (info.memberLimit === null || info.seatsUsed < info.memberLimit) return null;
    if (info.plan === "team") {
      return (
        <p className="mb-4 text-sm text-ink-soft">
          There&rsquo;s room for {info.memberLimit} people, open invitations included. Remove someone or cancel an invitation to make room.
        </p>
      );
    }
    return (
      <div className="mb-4">
        <UpgradeNote orgId={orgId} plan={info.plan === "pro" ? "team" : "pro"} title={info.plan === "free" ? "Bring your team" : "Room for more people"}>
          {info.plan === "free"
            ? "Free is for one person. Pro adds up to 3 people, Team up to 15."
            : `Your plan includes ${info.memberLimit} people, invitations included. Team has room for 15.`}
        </UpgradeNote>
      </div>
    );
  }

  const limit = info.documentLimit;
  if (limit === null) return null;
  const used = kind === "quote" ? info.quotesThisMonth : info.invoicesThisMonth;
  const noun = kind === "quote" ? "quotes" : "invoices";
  if (used >= limit) {
    return (
      <div className="mb-4">
        <UpgradeNote orgId={orgId} plan="pro" title={`You've used your ${limit} free ${noun} this month`}>
          <T>Your allowance starts again on the 1st. Pro has no limit, from €15 a month.</T>
        </UpgradeNote>
      </div>
    );
  }
  if (used >= limit - 3) {
    return (
      <p className="mb-4 text-sm text-ink-soft">
        {used} of {limit} free {noun} used this month.{" "}
        <a href={`/o/${orgId}/billing`} className="font-medium text-ink underline underline-offset-2">
          <T>See plans</T>
        </a>
      </p>
    );
  }
  return null;
}
