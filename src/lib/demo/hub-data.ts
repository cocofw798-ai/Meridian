import type { DayPart } from "@/components/hub/day-part";
import type { HubData } from "@/components/hub/hub-view";

/**
 * Made-up numbers for the public demo and local design previews. Nothing
 * here is read from or written to a database.
 */
export const DEMO_ORG = "00000000-0000-4000-8000-000000000000";
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

export function demoHubData(
  part: DayPart,
  empty: boolean,
  today = "Wednesday 9 December",
  monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
): HubData {
  const z = {
    draftCount: 0,
    openCount: 0,
    openTotalMinor: 0,
    wonMonthCount: 0,
    wonMonthTotalMinor: 0,
    currencyCode: "EUR",
  };
  return {
    orgId: DEMO_ORG,
    firstName: "Sam",
    dayPart: part,
    today,
    timeZone: "Europe/Amsterdam",
    currency: "EUR",
    quotes: empty
      ? z
      : {
          draftCount: 2,
          openCount: 4,
          openTotalMinor: 1_284_000,
          wonMonthCount: 3,
          wonMonthTotalMinor: 615_000,
          currencyCode: "EUR",
        },
    invoices: empty
      ? {
          draftCount: 0,
          unpaidCount: 0,
          unpaidTotalMinor: 0,
          overdueCount: 0,
          overdueTotalMinor: 0,
          paidMonthCount: 0,
          paidMonthTotalMinor: 0,
          currencyCode: "EUR",
        }
      : {
          draftCount: 1,
          unpaidCount: 3,
          unpaidTotalMinor: 342_500,
          overdueCount: 1,
          overdueTotalMinor: 98_000,
          paidMonthCount: 5,
          paidMonthTotalMinor: 471_200,
          currencyCode: "EUR",
        },
    goalMinor: empty ? null : 800_000,
    canSetGoal: true,
    followUps: empty
      ? []
      : [
          {
            kind: "quote",
            id: "2",
            number: 41,
            title: "Bathroom renovation",
            customerName: "Lisa de Vries",
            totalMinor: 485_000,
            currencyCode: "EUR",
            since: ago(72),
            viewCount: 3,
            lastViewedAt: ago(5),
            question: "Can the tiles be matte instead of glossy?",
            phone: null,
            reminder: null,
            expiry: null,
            toInvoice: false,
          },
          {
            kind: "quote",
            id: "4",
            number: 40,
            title: "Shower re-grout",
            customerName: "Emma Visser",
            totalMinor: 64_500,
            currencyCode: "EUR",
            since: ago(26),
            viewCount: 0,
            lastViewedAt: null,
            question: null,
            phone: null,
            reminder: null,
            expiry: null,
            toInvoice: true,
          },
          {
            kind: "invoice",
            id: "1",
            number: 12,
            title: "Garden wall",
            customerName: "Tom Bakker",
            totalMinor: 98_000,
            currencyCode: "EUR",
            since: ago(24 * 6),
            viewCount: 2,
            lastViewedAt: ago(30),
            question: null,
            phone: null,
            reminder: "Hi Tom, a friendly reminder about invoice INV-0012.",
            expiry: null,
            toInvoice: false,
          },
          {
            kind: "quote",
            id: "3",
            number: 39,
            title: "New fence",
            customerName: "Ahmed Yilmaz",
            totalMinor: 126_000,
            currencyCode: "EUR",
            since: ago(96),
            viewCount: 0,
            lastViewedAt: null,
            question: null,
            phone: null,
            reminder: "Hi Ahmed, a quick reminder that the quote for your new fence is valid until tomorrow.",
            expiry: { label: "tomorrow", expired: false },
            toInvoice: false,
          },
        ],
    newLeads: empty
      ? []
      : [
          {
            id: "l1",
            name: "Sarah Koster",
            email: null,
            phone: "+31 6 1234 5678",
            company: null,
            message: "Can you redo our kitchen tiles before Christmas?",
            source: "form",
            status: "new",
            statusChangedAt: ago(2),
            contactId: null,
            createdAt: ago(2),
          },
        ],
    openLeads: empty
      ? []
      : [
          {
            id: "l1",
            name: "Sarah Koster",
            email: null,
            phone: null,
            company: null,
            message: null,
            source: "form",
            status: "new",
            statusChangedAt: ago(2),
            contactId: null,
            createdAt: ago(2),
          },
          {
            id: "l2",
            name: "Lisa de Vries",
            email: null,
            phone: null,
            company: null,
            message: null,
            source: "manual",
            status: "quoted",
            statusChangedAt: ago(72),
            contactId: null,
            createdAt: ago(120),
          },
          {
            id: "l3",
            name: "Mark Peters",
            email: null,
            phone: null,
            company: "Peters BV",
            message: null,
            source: "manual",
            status: "contacted",
            statusChangedAt: ago(30),
            contactId: null,
            createdAt: ago(50),
          },
        ],
    leadCounts: empty
      ? { new: 0, contacted: 0, quoted: 0, won: 0, lost: 0 }
      : { new: 3, contacted: 2, quoted: 4, won: 6, lost: 1 },
    recentQuotes: empty
      ? []
      : [
          {
            id: "q1",
            number: 42,
            title: "Kitchen tiles",
            customerName: "Sarah Koster",
            status: "draft",
            totalMinor: 214_000,
            currencyCode: "EUR",
            createdAt: ago(1),
            statusChangedAt: ago(1),
            viewCount: 0,
            validUntil: null,
          },
          {
            id: "q2",
            number: 41,
            title: "Bathroom renovation",
            customerName: "Lisa de Vries",
            status: "sent",
            totalMinor: 485_000,
            currencyCode: "EUR",
            createdAt: ago(80),
            statusChangedAt: ago(72),
            viewCount: 3,
            validUntil: inDays(9),
          },
          {
            id: "q3",
            number: 40,
            title: "Roof repair",
            customerName: "Mark Peters",
            status: "accepted",
            totalMinor: 310_000,
            currencyCode: "EUR",
            createdAt: ago(140),
            statusChangedAt: ago(100),
            viewCount: 2,
            validUntil: null,
          },
          {
            id: "q4",
            number: 38,
            title: "Shed",
            customerName: "Eva Jansen",
            status: "declined",
            totalMinor: 89_000,
            currencyCode: "EUR",
            createdAt: ago(300),
            statusChangedAt: ago(200),
            viewCount: 1,
            validUntil: null,
          },
        ],
    setup: [
      {
        done: true,
        href: "#",
        label: "Turn on your inquiry form",
        icon: "link",
      },
      { done: !empty, href: "#", label: "Send your first quote", icon: "send" },
      {
        done: false,
        href: "#",
        label: "Add your business details",
        icon: "shield",
      },
      { done: false, href: "#", label: "Add your logo", icon: "sparkles" },
      {
        done: !empty,
        href: "#",
        label: "Add your payment details",
        icon: "receipt",
      },
      { done: false, href: "#", label: "Invite a teammate", icon: "team" },
    ],
    actions: [
      { href: "#", label: "New quote", icon: "quote" },
      { href: "#", label: "Add lead", icon: "leads" },
      { href: "#", label: "New invoice", icon: "receipt" },
      { href: "#", label: "Add customer", icon: "customers" },
      { href: "#", label: "Share form", icon: "link" },
    ],
    sample: empty ? "offer" : null,
    contactCount: 14,
    memberCount: 2,
    months: monthLabels.map((label, i) => ({
      month: String(i),
      label,
      totalMinor: empty
        ? 0
        : [184_000, 236_000, 198_000, 312_000, 268_000, 341_000, 212_000, 348_000, 296_000, 451_000, 503_000, 615_000].slice(-monthLabels.length)[i],
    })),
    hotQuotes: empty
      ? []
      : [
          { id: "q2", number: 41, title: "Bathroom renovation", customerName: "Lisa de Vries", totalMinor: 485_000, currencyCode: "EUR", validUntil: inDays(9), sentAt: ago(72), viewCount: 3 },
          { id: "q5", number: 39, title: "Three rental flats", customerName: "Eva Jansen", totalMinor: 412_000, currencyCode: "EUR", validUntil: inDays(16), sentAt: ago(50), viewCount: 1 },
          { id: "q6", number: 37, title: "Hallway and toilet", customerName: "Ahmed Yilmaz", totalMinor: 236_000, currencyCode: "EUR", validUntil: inDays(4), sentAt: ago(150), viewCount: 2 },
          { id: "q7", number: 36, title: "Office kitchen splashback", customerName: "Tom Bakker", totalMinor: 151_000, currencyCode: "EUR", validUntil: null, sentAt: ago(30), viewCount: 0 },
        ],
    winRate: empty ? { won: 0, decided: 0 } : { won: 18, decided: 27 },
  };
}
