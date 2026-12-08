import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { countContacts } from "@/modules/contacts/queries";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function OverviewPage({ params }: PageProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const { organization, role, userId } = await getOrganizationContext(orgId);
  const [contactCount, members] = await Promise.all([countContacts(orgId), listMembers(orgId)]);
  const me = members.find((m) => m.userId === userId);

  const steps = [
    can.writeContacts(role) && contactCount === 0
      ? { href: `/o/${orgId}/customers/new`, label: "Add your first customer" }
      : null,
    can.manageMembers(role) && members.length === 1
      ? { href: `/o/${orgId}/members`, label: "Invite a teammate" }
      : null,
  ].filter((s): s is { href: string; label: string } => s !== null);

  return (
    <>
      <PageHeader
        title={me?.displayName ? `Welcome, ${me.displayName}` : "Welcome"}
        description={organization.name}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href={`/o/${orgId}/customers`} className="rounded-xl border border-line bg-surface p-4 hover:border-brand-600">
          <p className="text-sm text-ink-soft">Customers</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{contactCount}</p>
        </Link>
        <Link href={`/o/${orgId}/members`} className="rounded-xl border border-line bg-surface p-4 hover:border-brand-600">
          <p className="text-sm text-ink-soft">Team members</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{members.length}</p>
        </Link>
      </div>

      {steps.length > 0 ? (
        <Card className="mt-4">
          <CardHeader title="Get started" />
          <ul className="divide-y divide-line">
            {steps.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="flex min-h-12 items-center justify-between px-4 text-sm font-medium text-brand-700 hover:bg-muted sm:px-5">
                  {s.label}
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="mt-4">
        <CardHeader title="Organization" />
        <CardBody>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            <dt className="text-ink-soft">Your role</dt>
            <dd><Badge tone={role === "owner" ? "brand" : "neutral"}>{ROLE_LABELS[role]}</Badge></dd>
            <dt className="text-ink-soft">Currency</dt>
            <dd>{organization.currencyCode}</dd>
            <dt className="text-ink-soft">Timezone</dt>
            <dd>{organization.timezone.replaceAll("_", " ")}</dd>
            <dt className="text-ink-soft">Created</dt>
            <dd>{new Date(organization.createdAt).toLocaleDateString("en", { dateStyle: "medium", timeZone: organization.timezone })}</dd>
          </dl>
        </CardBody>
      </Card>
    </>
  );
}
