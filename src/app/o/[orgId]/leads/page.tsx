import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { InquiryFormCard } from "@/components/leads/inquiry-form-card";
import { LeadBoard } from "@/components/leads/lead-board";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { env } from "@/lib/env";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getInquiryForm } from "@/modules/inquiry-forms/queries";
import { getLeadBoard } from "@/modules/leads/board";
import { countLeadsByStatus, listAssignedLeadIds, listLeads, parseStatusFilter } from "@/modules/leads/queries";
import { getPlanInfo } from "@/modules/billing/queries";
import { LEAD_STATUSES } from "@/modules/leads/schema";
import { STATUS_META } from "@/modules/leads/status";
import { summarizeLeads, waitingDays } from "@/modules/leads/summary";
import { nowMs } from "@/modules/jobs/list";
import { StatusTabs } from "@/components/docs/status-tabs";
import { LeadsSummaryPanel } from "@/components/leads/leads-summary";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";

const DOTS = { new: "bg-sky-500", contacted: "bg-violet-500", quoted: "bg-amber-500", won: "bg-brand-500", lost: "bg-zinc-400" };
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function LeadsPage({ params, searchParams }: PageProps<"/o/[orgId]/leads">) {
  const { orgId } = await params;
  const { status, view } = await searchParams;
  const board = view !== "list" && status === undefined;
  const mineAsked = status === "mine";
  const filter = mineAsked ? "all" : parseStatusFilter(status);
  const { role, organization, userId } = await getOrganizationContext(orgId);
  const [allLeads, counts, form, plan, boardData] = await Promise.all([
    board ? Promise.resolve([]) : listLeads(orgId, filter),
    countLeadsByStatus(orgId),
    getInquiryForm(orgId),
    getPlanInfo(orgId),
    getLeadBoard(orgId),
  ]);
  const now = nowMs();
  const summary = summarizeLeads(boardData.leads, now);
  const values = new Map(boardData.leads.map((l) => [l.id, l.valueMinor]));
  const cur = boardData.currency;
  // Team: "Mine" shows the leads given to you.
  const myIds = plan.plan === "team" ? await listAssignedLeadIds(orgId, userId) : null;
  const mine = mineAsked && myIds !== null;
  const leads = mine ? allLeads.filter((l) => myIds.has(l.id)) : allLeads;
  const canWrite = can.writeLeads(role);
  const openCount = counts.new + counts.contacted + counts.quoted;

  const tabs = [
    ...(myIds ? [{ key: "mine", label: "Mine", count: myIds.size }] : []),
    { key: "open", label: "Open", count: openCount },
    ...LEAD_STATUSES.map((s) => ({ key: s, label: STATUS_META[s].label, count: counts[s] })),
    { key: "all", label: "All", count: undefined },
  ];

  return (
    <>
      <PageHeader
        title="Leads"
        description="People who might become customers."
        action={
          canWrite ? (
            <ButtonLink href={`/o/${orgId}/leads/new`}>
              <Icon name="plus" className="h-4 w-4" /> <T>Add lead</T>
            </ButtonLink>
          ) : undefined
        }
      />

      <LeadsSummaryPanel s={summary} won={boardData.won} currency={cur} listHref={(st) => `/o/${orgId}/leads?status=${st}&view=list`} />

      <div className="space-y-5">
        <InquiryFormCard organizationId={orgId} form={form} siteUrl={env.siteUrl} canManage={can.manageInquiryForm(role)} />

        <div role="tablist" aria-label="View" className="inline-flex rounded-xl bg-muted p-1 text-sm font-medium">
          {[
            { key: "board", label: "Board", icon: "board" as const, href: `/o/${orgId}/leads` },
            { key: "list", label: "List", icon: "list" as const, href: `/o/${orgId}/leads?view=list` },
          ].map((v) => {
            const on = (v.key === "board") === board;
            return (
              <Link
                key={v.key}
                role="tab"
                aria-selected={on}
                href={v.href}
                className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 transition", on ? "bg-surface text-ink shadow-soft-sm" : "text-ink-soft hover:text-ink")}
              >
                <Icon name={v.icon} className="h-4 w-4" /> <T>{v.label}</T>
              </Link>
            );
          })}
        </div>

        {board ? (
          <LeadBoard orgId={orgId} data={boardData} canWrite={canWrite} timezone={organization.timezone} />
        ) : (
        <>
        <StatusTabs
          active={mine ? "mine" : filter}
          tabs={tabs.map((t) => ({
            key: t.key,
            label: t.label,
            count: t.count,
            dot: t.key in DOTS ? DOTS[t.key as keyof typeof DOTS] : undefined,
            href: `/o/${orgId}/leads${t.key === "open" ? "?view=list" : `?status=${t.key}&view=list`}`,
          }))}
        />

        <Card className="overflow-hidden">
          {leads.length === 0 ? (
            <EmptyState
              icon="leads"
              title={filter === "open" ? "No open leads" : "Nothing here"}
              description={
                filter === "open"
                  ? "New inquiries from your form, and leads you add yourself, will show up here."
                  : "No leads with this status yet."
              }
              action={canWrite && filter === "open" ? <ButtonLink href={`/o/${orgId}/leads/new`} variant="secondary"><T>Add a lead</T></ButtonLink> : undefined}
            />
          ) : (
            <ul key={filter} className="divide-y divide-line/70">
              {leads.map((l, i) => {
                const wait = waitingDays(l.status, l.createdAt, now);
                const value = values.get(l.id) ?? null;
                return (
                  <li key={l.id} className="animate-enter" style={stagger(Math.min(i, 10))}>
                    <Link href={`/o/${orgId}/leads/${l.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
                      <Avatar name={l.name} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium">{l.name}</span>
                          {l.source !== "manual" ? (
                            <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-ink-soft uppercase">
                              <T>{l.source === "booking" ? "Booking" : "Form"}</T>
                            </span>
                          ) : null}
                        </span>
                        <span className="block truncate text-sm text-ink-soft">
                          {l.message ?? l.company ?? l.email ?? l.phone ?? <T>No details</T>}
                        </span>
                        {wait !== null ? (
                          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-brick-50 px-2 py-0.5 text-xs font-medium text-brick-700 ring-1 ring-brick-200">
                            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brick-500" />
                            <T vars={{ n: wait }}>{wait === 1 ? "Waiting 1 day for you" : "Waiting {n} days for you"}</T>
                          </span>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {value ? <span className="text-sm font-semibold tabular-nums">{formatMoney(value, cur)}</span> : null}
                        <Badge tone={STATUS_META[l.status].tone} dot>{STATUS_META[l.status].label}</Badge>
                        <span className="text-xs text-ink-faint">{relativeTime(l.createdAt, organization.timezone)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        </>
        )}
      </div>
    </>
  );
}
