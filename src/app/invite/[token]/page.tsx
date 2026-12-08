import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { acceptInvitation } from "@/modules/invitations/actions";
import { getInvitationPreview } from "@/modules/invitations/queries";

export const metadata: Metadata = { title: "Invitation", referrer: "no-referrer" };

async function Invitation({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  const { token } = await params;
  const user = await requireUser();
  const invite = await getInvitationPreview(token);

  if (!invite) {
    return <Alert tone="error">This invitation link is not valid. Ask the person who invited you for a new one.</Alert>;
  }

  const messages = {
    accepted: "This invitation has already been used.",
    revoked: "This invitation was cancelled. Ask for a new one if you still need access.",
    expired: "This invitation has expired. Ask the person who invited you to send a new one.",
  } as const;

  if (invite.status !== "pending") {
    return (
      <>
        <Alert tone="error">{messages[invite.status]}</Alert>
        <ButtonLink href="/organizations" variant="secondary" className="mt-4">
          Go to your organizations
        </ButtonLink>
      </>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Join {invite.organizationName}</h1>
      <p className="mt-2 text-sm text-ink-soft">
        You&apos;ve been invited as <strong className="text-ink">{ROLE_LABELS[invite.role]}</strong>. The invitation
        expires {new Date(invite.expiresAt).toLocaleDateString("en", { dateStyle: "medium" })}.
      </p>
      {invite.emailMatches ? (
        <ActionForm action={acceptInvitation} className="mt-5">
          <input type="hidden" name="token" value={token} />
          <SubmitButton className="w-full" pendingLabel="Joining…">
            Accept invitation
          </SubmitButton>
        </ActionForm>
      ) : (
        <div className="mt-5">
          <Alert tone="error">
            This invitation was sent to a different email address than the one you&apos;re signed in with
            {user.email ? ` (${user.email})` : ""}. Sign in with the invited address to accept it.
          </Alert>
        </div>
      )}
    </>
  );
}

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-md px-4 py-10">
        <Card>
          <CardBody className="py-6">
            <Suspense fallback={<PageSkeleton />}>
              <Invitation params={params} />
            </Suspense>
          </CardBody>
        </Card>
      </main>
    </>
  );
}
