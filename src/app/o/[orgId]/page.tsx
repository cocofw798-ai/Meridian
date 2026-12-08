import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { relativeTime } from "@/lib/format";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { countContacts } from "@/modules/contacts/queries";
import { getInquiryForm } from "@/modules/inquiry-forms/queries";
import { countLeadsByStatus, listLeads } from "@/modules/leads/queries";
import { STATUS_META } from "@/modules/leads/status";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

function Stat({ href, icon, label, value, sub }: { href: string; icon: IconName; label: string; value: number; sub?: string }) {
  return (
    <Link href={href} className="group rounded-2xl border border-line/80 bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised">
      <span className="flex items-center justify-between text-ink-soft">
        <span className="text-sm">{label}</span>
        <Icon name={icon} className="h-[18px] w-[18px] text-ink-faint group-hover:text-brand-600" />
      </span>
      <span className="mt-2 block text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
      {sub ? <span className="mt-0.5 block text-xs text-ink-faint">{sub}</span> : null}
    </Link>
  );
}

export default async function OverviewPage({ params }: PageProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const { organization, role, userId } = await getOrganizationContext(orgId);
  const [contactCount, members, counts, recent, form] = await Promise.all([
    countContacts(orgId),
    listMembers(orgId),
    countLeadsByStatus(orgId),
    listLeads(orgId, "open"),
    getInquiryForm(orgId),
  ]);
  const me = members.find((m) => m.userId === userId);
  const firstName = me?.displayName?.split(" ")[0];
  const openLeads = counts.new + counts.contacted + counts.quoted;
  const hour = Number(new Date().toLocaleString("en", { hour: "numeric", hour12: false, timeZone: organization.timezone }));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const steps = [
    can.manageInquiryForm(role) && !form?.enabled
      ? { href: `/o/${orgId}/leads`, label: "Turn on your inquiry form", icon: "link" as const }
      : null,
    can.writeContacts(role) && contactCount === 0
      ? { href: `/o/${orgId}/customers/new`, label: "Add your first customer", icon: "customers" as const }
      : null,
    can.manageMembers(role) && members.length === 1
      ? { href: `/o/${orgId}/members`, label: "Invite a teammate", icon: "team" as const }
      : null,
  ].filter((s) => s !== null);

  return (
    <>
      <header className="mb-6">
        <p className="text-sm text-ink-soft">{organization.name}</p>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight sm:text-3xl">
          {greeting}{firstName ? `, ${firstName}` : ""}
        </h1>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat href={`/o/${orgId}/leads?status=new`} icon="leads" label="New leads" value={counts.new} sub={`${openLeads} open in total`} />
        <Stat href={`/o/${orgId}/customers`} icon="customers" label="Customers" value={contactCount} sub={`${counts.won} won from leads`} />
        <div className="col-span-2 sm:col-span-1">
          <Stat href={`/o/${orgId}/members`} icon="team" label="Team" value={members.length} sub={`You're ${ROLE_LABELS[role].toLowerCase()}`} />
        </div>
      </div>

      {steps.length > 0 ? (
        <Card className="mt-5">
          <CardHeader title="Get set up" />
          <ul className="divide-y divide-line/70">
            {steps.map((s) => (
              <li key={s.href + s.label}>
                <Link href={s.href} className="flex min-h-14 items-center gap-3 px-4 text-sm font-medium hover:bg-muted/60 sm:px-5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon name={s.icon} className="h-4 w-4" /></span>
                  <span className="flex-1">{s.label}</span>
                  <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="mt-5">
        <CardHeader
          title="Open leads"
          action={<Link href={`/o/${orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
        />
        {recent.length === 0 ? (
          <CardBody><p className="text-sm text-ink-soft">No open leads right now.</p></CardBody>
        ) : (
          <ul className="divide-y divide-line/70">
            {recent.slice(0, 5).map((l) => (
              <li key={l.id}>
                <Link href={`/o/${orgId}/leads/${l.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                  <Avatar name={l.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium">{l.name}</span>
                  <Badge tone={STATUS_META[l.status].tone} dot>{STATUS_META[l.status].label}</Badge>
                  <span className="hidden w-20 text-right text-xs text-ink-faint sm:block">{relativeTime(l.createdAt, organization.timezone)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
