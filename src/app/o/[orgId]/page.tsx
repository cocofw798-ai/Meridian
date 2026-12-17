import { HubView, type HubAction, type HubStep } from "@/components/hub/hub-view";
import { dayPartFor } from "@/components/hub/day-part";
import { getAppLocale } from "@/lib/i18n/app";
import { intlLocale } from "@/lib/i18n/public";
import { can } from "@/lib/permissions";
import { countContacts } from "@/modules/contacts/queries";
import { listFollowUps } from "@/modules/follow-ups/queries";
import { getInquiryForm } from "@/modules/inquiry-forms/queries";
import { getInvoiceSummary } from "@/modules/invoices/queries";
import { countLeadsByStatus, listLeads } from "@/modules/leads/queries";
import { listMembers } from "@/modules/members/queries";
import { getBusinessDetails, getMonthlyGoal, getOrganizationContext, getPaymentSettings, hasLogo } from "@/modules/organizations/queries";
import { getQuoteSummary, listQuotes, wonByMonth } from "@/modules/quotes/queries";
import { getOverviewExtras } from "@/modules/quotes/overview";
import { hasSampleData } from "@/modules/sample-data/queries";
import { runInvoiceSchedules } from "@/modules/invoices/queries";

/** How long a new business shows its "it's live" moment. */
const JUST_BUILT_MS = 15 * 60_000;

export default async function HomePage({ params }: PageProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const [{ organization, role, userId }, locale] = await Promise.all([getOrganizationContext(orgId), getAppLocale()]);
  // Pro: repeat invoices that are due become drafts now.
  await runInvoiceSchedules(orgId);
  const [contactCount, members, leadCounts, openLeads, form, quotes, recentQuotes, invoices, payment, sample, followUps, business, goalMinor, months, logo, extras] =
    await Promise.all([
      countContacts(orgId),
      listMembers(orgId),
      countLeadsByStatus(orgId),
      listLeads(orgId, "open"),
      getInquiryForm(orgId),
      getQuoteSummary(orgId),
      listQuotes(orgId),
      getInvoiceSummary(orgId),
      getPaymentSettings(orgId),
      hasSampleData(orgId),
      listFollowUps(orgId),
      getBusinessDetails(orgId),
      getMonthlyGoal(orgId),
      wonByMonth(orgId, 12),
      hasLogo(orgId),
      getOverviewExtras(orgId),
    ]);

  const tz = organization.timezone;
  const now = new Date();
  const hour = Number(now.toLocaleString("en", { hour: "numeric", hour12: false, timeZone: tz }));
  const isEmpty =
    contactCount === 0 &&
    recentQuotes.length === 0 &&
    Object.values(leadCounts).every((n) => n === 0) &&
    invoices.draftCount + invoices.unpaidCount === 0;
  const me = members.find((m) => m.userId === userId);

  const setup: Array<HubStep & { show: boolean }> = [
    { done: Boolean(form?.enabled), href: `/o/${orgId}/leads`, label: "Turn on your inquiry form", icon: "link", show: can.manageInquiryForm(role) },
    { done: recentQuotes.some((q) => q.status !== "draft"), href: `/o/${orgId}/quotes/first`, label: "Send your first quote", icon: "send", show: can.writeQuotes(role) },
    { done: Boolean(business.address), href: `/o/${orgId}/settings#business`, label: "Add your business details", icon: "shield", show: can.editSettings(role) },
    { done: logo, href: `/o/${orgId}/settings#logo`, label: "Add your logo", icon: "sparkles", show: can.editSettings(role) },
    { done: Boolean(payment.details), href: `/o/${orgId}/settings#payments`, label: "Add your payment details", icon: "receipt", show: can.editSettings(role) },
    { done: contactCount > 0, href: `/o/${orgId}/customers/new`, label: "Add a customer", icon: "customers", show: can.writeContacts(role) },
    { done: members.length > 1, href: `/o/${orgId}/members`, label: "Invite a teammate", icon: "team", show: can.manageMembers(role) },
  ];

  const actions: Array<HubAction & { show: boolean }> = [
    { href: `/o/${orgId}/quotes/new`, label: "New quote", icon: "quote", show: can.writeQuotes(role) },
    { href: `/o/${orgId}/leads/new`, label: "Add lead", icon: "leads", show: can.writeLeads(role) },
    { href: `/o/${orgId}/invoices/new`, label: "New invoice", icon: "receipt", show: can.writeInvoices(role) },
    { href: `/o/${orgId}/customers/new`, label: "Add customer", icon: "customers", show: can.writeContacts(role) },
    { href: `/o/${orgId}/leads`, label: "Share form", icon: "link", show: true },
  ];

  return (
    <HubView
      data={{
        orgId,
        firstName: me?.displayName?.split(" ")[0] ?? null,
        justBuilt: now.getTime() - Date.parse(organization.createdAt) < JUST_BUILT_MS ? organization.name : null,
        dayPart: dayPartFor(hour),
        hour,
        today: now.toLocaleDateString(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: tz }),
        timeZone: tz,
        currency: quotes.currencyCode,
        quotes,
        invoices,
        goalMinor,
        canSetGoal: can.editSettings(role),
        followUps,
        newLeads: openLeads.filter((l) => l.status === "new"),
        openLeads,
        leadCounts,
        recentQuotes,
        setup: setup.filter((s) => s.show),
        actions: actions.filter((a) => a.show),
        sample: can.manageMembers(role) ? (sample ? "loaded" : isEmpty ? "offer" : null) : null,
        contactCount,
        memberCount: members.length,
        months,
        hotQuotes: extras.hotQuotes,
        winRate: extras.winRate,
      }}
    />
  );
}
