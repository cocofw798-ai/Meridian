import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { Referrals } from "@/modules/referrals/queries";
import { InviteShare } from "./invite-share";

const MAX_MONTHS = 12;

function day(iso: string, timeZone: string) {
  return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone });
}

/** Invite a business: your link, the reward while early access lasts, and who joined. */
export function InviteView({
  orgName,
  timeZone,
  referrals,
  earning,
}: {
  orgName: string;
  timeZone: string;
  referrals: Referrals | null;
  /** Whether invites still earn free months (early access). */
  earning: boolean;
}) {
  return (
    <>
      <PageHeader
        title="Invite a business"
        description="Know someone who runs a business? Send them your link. Meridian is free for them to start."
      />
      {!referrals ? (
        <Alert tone="info"><T>Invite links are being set up. Please check back in a minute.</T></Alert>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <div className="space-y-5">
            <Card>
              <CardHeader title="Your link" description={`Anyone who signs up with it and builds a business shows up here, as invited by ${orgName}.`} />
              <CardBody>
                <InviteShare
                  url={referrals.url}
                  message={`I use Meridian for quotes and invoices at ${orgName}. It's free to start and works on your phone. Here's my invite: ${referrals.url}`}
                />
              </CardBody>
            </Card>

            {earning ? (
              <Card>
                <CardBody className="space-y-4">
                  <div className="flex gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-surface">
                      <Icon name="sparkles" className="h-5 w-5 text-signal" />
                    </span>
                    <div>
                      <p className="font-medium"><T>A free month for each business</T></p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                        Everything is free during early access. When paid plans start, you keep it all for 30 more days, plus one month for each
                        business that joins with your link and sends its first quote or invoice. Up to {MAX_MONTHS} months.
                      </p>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-ink-soft"><T>Free months earned</T></span>
                      <span className="font-medium tabular-nums">
                        {referrals.months} of {MAX_MONTHS}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.round((referrals.months / MAX_MONTHS) * 100)}%` }}
                      />
                    </div>
                  </div>
                </CardBody>
              </Card>
            ) : null}
          </div>

          <Card>
            <CardHeader
              title="Joined with your link"
              description={referrals.total > 0 ? `${referrals.total} ${referrals.total === 1 ? "business" : "businesses"} so far.` : undefined}
            />
            {referrals.joined.length === 0 ? (
              <CardBody className="flex flex-col items-center py-10 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <Icon name="building" />
                </span>
                <p className="mt-3 font-medium"><T>No one yet</T></p>
                <p className="mt-1 max-w-xs text-sm text-ink-soft">
                  <T>Send your link to a business you know. They&rsquo;ll show up here as soon as they build theirs.</T>
                </p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-line/70">
                {referrals.joined.map((j, i) => (
                  <li key={`${j.name}-${j.joinedAt}-${i}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <Avatar name={j.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{j.name}</span>
                      <span className="block text-xs text-ink-faint">Joined {day(j.joinedAt, timeZone)}</span>
                    </span>
                    {j.counts ? (
                      <Badge tone="brand" dot>
                        <T>Counts</T>
                      </Badge>
                    ) : (
                      <span className="text-right text-xs leading-tight text-ink-faint">
                        Counts after their
                        <br />
                        first quote or invoice
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      <p className="mt-5 text-sm leading-relaxed text-ink-soft">
        <T>You see each invited business&rsquo;s name, the day it joined and whether it has sent its first quote or invoice. Nothing else.</T>
      </p>
    </>
  );
}
