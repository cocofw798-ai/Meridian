import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { FollowUpsCard } from "@/components/org/follow-ups-card";
import { SampleDataCard } from "@/components/org/sample-data-card";
import { QuoteRow } from "@/components/quotes/quote-row";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { stagger } from "@/lib/motion";
import { can } from "@/lib/permissions";
import { countContacts } from "@/modules/contacts/queries";
import { listFollowUps } from "@/modules/follow-ups/queries";
import { getInquiryForm } from "@/modules/inquiry-forms/queries";
import { getInvoiceSummary } from "@/modules/invoices/queries";
import { countLeadsByStatus, listLeads } from "@/modules/leads/queries";
import { STATUS_META } from "@/modules/leads/status";
import { listMembers } from "@/modules/members/queries";
import { getBusinessDetails, getOrganizationContext, getPaymentSettings } from "@/modules/organizations/queries";
import { getQuoteSummary, listQuotes } from "@/modules/quotes/queries";
import { hasSampleData } from "@/modules/sample-data/queries";

const FUNNEL = [
  { key: "new", bar: "bg-sky-400" },
  { key: "contacted", bar: "bg-violet-400" },
  { key: "quoted", bar: "bg-amber-400" },
  { key: "won", bar: "bg-brand-500" },
] as const;

export default async function OverviewPage({ params }: PageProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const { organization, role, userId } = await getOrganizationContext(orgId);
  const [contactCount, members, counts, openLeads, form, summary, recentQuotes, invoices] = await Promise.all([
    countContacts(orgId),
    listMembers(orgId),
    countLeadsByStatus(orgId),
    listLeads(orgId, "open"),
    getInquiryForm(orgId),
    getQuoteSummary(orgId),
    listQuotes(orgId),
    getInvoiceSummary(orgId),
  ]);
  const [payment, sample, followUps, business] = await Promise.all([
    getPaymentSettings(orgId),
    hasSampleData(orgId),
    listFollowUps(orgId),
    getBusinessDetails(orgId),
  ]);
  const tz = organization.timezone;
  const isEmpty =
    contactCount === 0 &&
    recentQuotes.length === 0 &&
    Object.values(counts).every((n) => n === 0) &&
    invoices.draftCount + invoices.unpaidCount === 0;
  const me = members.find((m) => m.userId === userId);
  const firstName = me?.displayName?.split(" ")[0];
  const hour = Number(new Date().toLocaleString("en", { hour: "numeric", hour12: false, timeZone: tz }));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", timeZone: tz });
  const cur = summary.currencyCode;
  const funnelMax = Math.max(1, ...FUNNEL.map((f) => counts[f.key]));
  const openCount = counts.new + counts.contacted + counts.quoted;

  const setup = [
    { done: Boolean(form?.enabled), href: `/o/${orgId}/leads`, label: "Turn on your inquiry form", icon: "link" as IconName, show: can.manageInquiryForm(role) },
    { done: recentQuotes.some((q) => q.status !== "draft"), href: `/o/${orgId}/quotes/new`, label: "Send your first quote", icon: "send" as IconName, show: can.writeQuotes(role) },
    { done: Boolean(business.address), href: `/o/${orgId}/settings#business`, label: "Add your business details", icon: "shield" as IconName, show: can.editSettings(role) },
    { done: Boolean(payment.details), href: `/o/${orgId}/settings#payments`, label: "Add your payment details", icon: "receipt" as IconName, show: can.editSettings(role) },
    { done: contactCount > 0, href: `/o/${orgId}/customers/new`, label: "Add a customer", icon: "customers" as IconName, show: can.writeContacts(role) },
    { done: members.length > 1, href: `/o/${orgId}/members`, label: "Invite a teammate", icon: "team" as IconName, show: can.manageMembers(role) },
  ].filter((s) => s.show);
  const doneCount = setup.filter((s) => s.done).length;

  const actions: Array<{ href: string; label: string; icon: IconName; show: boolean }> = [
    { href: `/o/${orgId}/quotes/new`, label: "New quote", icon: "quote", show: can.writeQuotes(role) },
    { href: `/o/${orgId}/invoices/new`, label: "New invoice", icon: "receipt", show: can.writeInvoices(role) },
    { href: `/o/${orgId}/leads/new`, label: "Add lead", icon: "leads", show: can.writeLeads(role) },
    { href: `/o/${orgId}/customers/new`, label: "Add customer", icon: "customers", show: can.writeContacts(role) },
    { href: `/o/${orgId}/leads`, label: "Share form", icon: "link", show: true },
  ];

  return (
    <>
      <header className="mb-5">
        <p className="text-sm text-ink-soft">{today}</p>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight sm:text-3xl">
          {greeting}{firstName ? `, ${firstName}` : ""}
        </h1>
      </header>

      {sample && can.manageMembers(role) ? (
        <SampleDataCard organizationId={orgId} mode="loaded" />
      ) : !sample && can.manageMembers(role) && isEmpty ? (
        <SampleDataCard organizationId={orgId} mode="offer" />
      ) : null}

      {/* Money */}
      <section className="animate-enter relative overflow-hidden rounded-3xl bg-chrome p-5 text-white shadow-raised sm:p-6" style={stagger(0)}>
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div aria-hidden className="animate-drift absolute -top-24 -right-20 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
        <div aria-hidden className="animate-drift absolute -bottom-28 -left-16 h-60 w-60 rounded-full bg-amber-400/10 blur-3xl [animation-delay:-9s]" />
        <div className="relative grid gap-5 sm:grid-cols-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-chrome-soft uppercase">
              <Icon name="trendingUp" className="h-4 w-4 text-brand-400" /> Won this month
            </p>
            <p className="text-gradient mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
              <CountUp value={summary.wonMonthTotalMinor} currency={cur} compact />
            </p>
            <p className="mt-1 text-sm text-chrome-soft">
              {summary.wonMonthCount} accepted {summary.wonMonthCount === 1 ? "quote" : "quotes"}
            </p>
          </div>
          <div className="sm:border-l sm:border-white/10 sm:pl-5">
            <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-chrome-soft uppercase">
              <Icon name="clock" className="h-4 w-4 text-amber-400" /> Waiting on customers
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
              <CountUp value={summary.openTotalMinor} currency={cur} compact />
            </p>
            <p className="mt-1 text-sm text-chrome-soft">
              {summary.openCount} sent · {summary.draftCount} {summary.draftCount === 1 ? "draft" : "drafts"}
            </p>
          </div>
        </div>
        <Link href={`/o/${orgId}/quotes`} className="relative mt-5 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-medium hover:bg-white/15">
          View quotes <Icon name="arrowRight" className="h-4 w-4" />
        </Link>
      </section>

      {/* Quick actions */}
      <nav aria-label="Quick actions" className="-mx-4 mt-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex gap-2.5 md:grid md:grid-cols-5">
          {actions.filter((a) => a.show).map((a, i) => (
            <li key={a.label} className="animate-enter shrink-0" style={stagger(i + 1)}>
              <Link href={a.href} className="lift flex min-h-12 items-center gap-2.5 rounded-2xl border border-line/80 bg-surface py-2.5 pr-4 pl-2.5 text-sm font-medium shadow-card">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={a.icon} className="h-4 w-4" /></span>
                {a.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <FollowUpsCard orgId={orgId} items={followUps} timeZone={tz} />

      {/* Invoices */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link
          href={`/o/${orgId}/invoices?status=${invoices.overdueCount ? "overdue" : "sent"}`}
          className="lift animate-enter rounded-2xl border border-line/80 bg-surface p-4 shadow-card"
          style={stagger(2)}
        >
          <span className="flex items-center justify-between text-sm text-ink-soft">
            To be paid <Icon name="receipt" className="h-[18px] w-[18px] text-ink-faint" />
          </span>
          <span className="mt-1.5 block text-2xl font-semibold tracking-tight tabular-nums">
            <CountUp value={invoices.unpaidTotalMinor} currency={invoices.currencyCode} compact />
          </span>
          <span className={cn("mt-0.5 block text-xs", invoices.overdueCount ? "font-medium text-red-700" : "text-ink-faint")}>
            {invoices.overdueCount ? `${invoices.overdueCount} overdue` : `${invoices.unpaidCount} unpaid`}
          </span>
        </Link>
        <Link href={`/o/${orgId}/invoices?status=paid`} className="lift animate-enter rounded-2xl border border-line/80 bg-surface p-4 shadow-card" style={stagger(3)}>
          <span className="flex items-center justify-between text-sm text-ink-soft">
            Paid this month <Icon name="check" className="h-[18px] w-[18px] text-brand-600" />
          </span>
          <span className="mt-1.5 block text-2xl font-semibold tracking-tight text-brand-700 tabular-nums">
            <CountUp value={invoices.paidMonthTotalMinor} currency={invoices.currencyCode} compact />
          </span>
          <span className="mt-0.5 block text-xs text-ink-faint">{invoices.paidMonthCount} paid</span>
        </Link>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Pipeline */}
        <Card className="animate-enter" style={stagger(3)}>
          <CardHeader
            title="Pipeline"
            description={`${openCount} open ${openCount === 1 ? "lead" : "leads"}`}
            action={<Link href={`/o/${orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline">Leads</Link>}
          />
          <CardBody>
            <ul className="space-y-3.5">
              {FUNNEL.map((f, i) => (
                <li key={f.key}>
                  <Link href={`/o/${orgId}/leads?status=${f.key}`} className="group block">
                    <span className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="text-ink-soft group-hover:text-ink">{STATUS_META[f.key].label}</span>
                      <span className="font-semibold tabular-nums">{counts[f.key]}</span>
                    </span>
                    <span className="block h-2.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className={cn("animate-grow-x block h-full rounded-full", f.bar)}
                        style={{ ...stagger(i), width: `${Math.max(counts[f.key] ? 6 : 0, (counts[f.key] / funnelMax) * 100)}%` }}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        {/* Setup, or team at a glance */}
        {doneCount < setup.length ? (
          <Card className="animate-enter" style={stagger(4)}>
            <CardHeader title="Get set up" description={`${doneCount} of ${setup.length} done`} />
            <div className="px-4 pt-3 sm:px-5">
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="animate-grow-x block h-full rounded-full bg-brand-500" style={{ width: `${(doneCount / setup.length) * 100}%` }} />
              </span>
            </div>
            <ul className="py-1">
              {setup.map((s) => (
                <li key={s.label}>
                  <Link href={s.href} className="flex min-h-13 items-center gap-3 px-4 py-2 text-sm hover:bg-muted/60 sm:px-5">
                    <span className={cn("grid h-7 w-7 place-items-center rounded-full", s.done ? "bg-brand-500 text-white" : "border border-line text-ink-faint")}>
                      <Icon name={s.done ? "check" : s.icon} className="h-3.5 w-3.5" strokeWidth={s.done ? 2.5 : 1.75} />
                    </span>
                    <span className={cn("flex-1", s.done ? "text-ink-faint line-through" : "font-medium")}>{s.label}</span>
                    {!s.done ? <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" /> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {[
              { href: `/o/${orgId}/customers`, label: "Customers", value: contactCount, icon: "customers" as IconName },
              { href: `/o/${orgId}/members`, label: "Team", value: members.length, icon: "team" as IconName },
            ].map((s, i) => (
              <Link key={s.label} href={s.href} className="lift animate-enter group rounded-2xl border border-line/80 bg-surface p-4 shadow-card" style={stagger(i + 4)}>
                <span className="flex items-center justify-between text-sm text-ink-soft">
                  {s.label}
                  <Icon name={s.icon} className="h-[18px] w-[18px] text-ink-faint group-hover:text-brand-600" />
                </span>
                <span className="mt-2 block text-3xl font-semibold tracking-tight tabular-nums"><CountUp value={s.value} /></span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="animate-enter overflow-hidden" style={stagger(5)}>
          <CardHeader
            title="Recent quotes"
            action={<Link href={`/o/${orgId}/quotes`} className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
          />
          {recentQuotes.length === 0 ? (
            <CardBody><p className="text-sm text-ink-soft">No quotes yet. Create one from a lead or from Quotes.</p></CardBody>
          ) : (
            <ul className="divide-y divide-line/70">
              {recentQuotes.slice(0, 5).map((q, i) => (
                <QuoteRow key={q.id} orgId={orgId} quote={q} index={i} timeZone={tz} />
              ))}
            </ul>
          )}
        </Card>

        <Card className="animate-enter" style={stagger(6)}>
          <CardHeader
            title="Open leads"
            action={<Link href={`/o/${orgId}/leads`} className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
          />
          {openLeads.length === 0 ? (
            <CardBody><p className="text-sm text-ink-soft">No open leads right now.</p></CardBody>
          ) : (
            <ul className="divide-y divide-line/70">
              {openLeads.slice(0, 5).map((l, i) => (
                <li key={l.id} className="animate-enter" style={stagger(i)}>
                  <Link href={`/o/${orgId}/leads/${l.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 sm:px-5">
                    <Avatar name={l.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="block text-xs text-ink-faint">{relativeTime(l.createdAt, tz)}</span>
                    </span>
                    <Badge tone={STATUS_META[l.status].tone} dot>{STATUS_META[l.status].label}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
