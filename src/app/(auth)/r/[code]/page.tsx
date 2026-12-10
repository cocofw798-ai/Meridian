import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { isReferralCode } from "@/lib/referral";
import { getReferralInvite } from "@/modules/referrals/queries";
import { InviteLanding } from "@/components/referrals/invite-landing";

export async function generateMetadata({ params }: PageProps<"/r/[code]">): Promise<Metadata> {
  const { code } = await params;
  const name = await getReferralInvite(code);
  return name
    ? {
        title: `${name} invited you to Meridian`,
        description: "Leads, quotes and invoices for small businesses, right on your phone. Free during early access.",
      }
    : { title: "Join Meridian" };
}

async function Invite({ params }: { params: PageProps<"/r/[code]">["params"] }) {
  const { code } = await params;
  const [name, user] = await Promise.all([getReferralInvite(code), getCurrentUser()]);

  if (!name || !isReferralCode(code)) {
    return (
      <>
        <h1 className="text-[30px] leading-[1.04]">This invite link doesn&rsquo;t work</h1>
        <p className="mt-2 mb-6 text-sm text-ink-soft">It may have been mistyped. You can still start with Meridian, free.</p>
        <ButtonLink href={user ? "/organizations/new" : "/register"} variant="signal" className="w-full">
          {user ? "Build your business" : "Create your free account"} <Icon name="arrowRight" className="h-4 w-4" />
        </ButtonLink>
      </>
    );
  }

  return <InviteLanding name={name} code={code} signedIn={Boolean(user)} />;
}

/** Where an invite link lands: who sent it, what Meridian is, and one way in. */
export default function InvitePage({ params }: PageProps<"/r/[code]">) {
  return (
    <Suspense>
      <Invite params={params} />
    </Suspense>
  );
}
