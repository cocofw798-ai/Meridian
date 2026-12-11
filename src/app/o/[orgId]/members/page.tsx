import { T } from "@/components/i18n/lang-provider";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { InviteForm } from "@/components/org/invite-form";
import { RoleSelect } from "@/components/org/member-controls";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { PageHeader } from "@/components/ui/page-header";
import { PlanUsageNotice } from "@/components/billing/plan-usage-notice";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { revokeInvitation } from "@/modules/invitations/actions";
import { listInvitations } from "@/modules/invitations/queries";
import { removeMember } from "@/modules/members/actions";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

const STATUS_TONE = { pending: "amber", accepted: "green", revoked: "neutral", expired: "neutral" } as const;

export default async function MembersPage({ params }: PageProps<"/o/[orgId]/members">) {
  const { orgId } = await params;
  const { role, userId } = await getOrganizationContext(orgId);
  const manage = can.manageMembers(role);
  const [members, invitations] = await Promise.all([
    listMembers(orgId),
    manage ? listInvitations(orgId) : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader title="Team" description="Who can access this organization, and what they can do." />
      {manage ? <PlanUsageNotice orgId={orgId} kind="people" /> : null}

      <div className="space-y-4">
        <Card>
          <CardHeader title={`Team (${members.length})`} />
          <ul className="divide-y divide-line/70">
            {members.map((m) => {
              const isMe = m.userId === userId;
              const editable = manage && !isMe && can.manage(role, m.role);
              return (
                <li key={m.membershipId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={m.displayName ?? m.email} />
                    <div className="min-w-0">
                    <p className="truncate font-medium">
                      {m.displayName ?? m.email}
                      {isMe ? <span className="ml-1 text-sm font-normal text-ink-soft">(you)</span> : null}
                    </p>
                    <p className="truncate text-sm text-ink-soft">{m.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {editable ? (
                      <RoleSelect membershipId={m.membershipId} role={m.role} options={can.assignableRoles(role)} />
                    ) : (
                      <Badge tone={m.role === "owner" ? "brand" : "neutral"}>{ROLE_LABELS[m.role]}</Badge>
                    )}
                    {editable || isMe ? (
                      <Confirm label={isMe ? "Leave" : "Remove"}>
                        <ActionForm action={removeMember} className="space-y-2">
                          <input type="hidden" name="membershipId" value={m.membershipId} />
                          <input type="hidden" name="userId" value={m.userId} />
                          <InlineFormMessage />
                          <SubmitButton variant="danger" size="sm" pendingLabel="Removing…">
                            {isMe ? "Yes, leave organization" : "Yes, remove"}
                          </SubmitButton>
                        </ActionForm>
                      </Confirm>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {manage ? (
          <>
            <Card>
              <CardHeader
                title="Invite someone"
                description="Creates a one-time link for a specific email address. They must sign in with that address to join."
              />
              <CardBody>
                <InviteForm organizationId={orgId} roles={can.invitableRoles(role)} />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Invitations" />
              {invitations.length === 0 ? (
                <CardBody><p className="text-sm text-ink-soft"><T>No invitations yet.</T></p></CardBody>
              ) : (
                <ul className="divide-y divide-line/70">
                  {invitations.map((inv) => (
                    <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{inv.email}</p>
                        <p className="text-sm text-ink-soft">
                          {ROLE_LABELS[inv.role]} ·{" "}
                          {inv.status === "pending"
                            ? `expires ${new Date(inv.expiresAt).toLocaleDateString("en", { dateStyle: "medium" })}`
                            : inv.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge>
                        {inv.status === "pending" && can.manage(role, inv.role) ? (
                          <ActionForm action={revokeInvitation} className="space-y-0">
                            <input type="hidden" name="invitationId" value={inv.id} />
                            <InlineFormMessage />
                            <SubmitButton variant="ghost" size="sm" pendingLabel="…"><T>Revoke</T></SubmitButton>
                          </ActionForm>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}
