import type { InvoiceListItem, InvoiceSummary } from "@/modules/invoices/queries";
import type { QuoteListItem, QuoteSummary } from "@/modules/quotes/queries";
import type { QuoteStatus } from "@/lib/types";
import { buildCustomerList, type CustomerFilter, type MoneyInvoice, type MoneyQuote } from "@/modules/contacts/money";
import type { Contact } from "@/modules/contacts/queries";
import { buildJobList, type JobFilter } from "@/modules/jobs/list";
import type { JobListItem } from "@/modules/jobs/queries";
import type { Booking } from "@/modules/business-page/queries";
import type { ExpenseListItem } from "@/modules/expenses/queries";
import { buildCustomerProfile, type ProfileInvoice, type ProfileJob, type ProfileQuote } from "@/modules/contacts/profile";

/** Made-up quotes and invoices for the public demo lists. Nothing is saved. */
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const day = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

type Q = [number, string, string, QuoteStatus, number, number, number, number | null];
const QUOTES: Q[] = [
  // number, title, customer, status, total (cents), hours ago, views, valid for (days)
  [48, "Kitchen tiles", "Sarah Koster", "draft", 214_000, 1, 0, null],
  [47, "Bathroom renovation", "Lisa de Vries", "sent", 485_000, 30, 3, 9],
  [46, "Garden fence, 24 m", "Jan Bakker", "sent", 162_500, 70, 0, 2],
  [45, "Attic insulation", "Noor Hendriks", "sent", 391_000, 120, 5, 16],
  [44, "Roof repair", "Mark Peters", "accepted", 310_000, 150, 2, null],
  [43, "Paint living room", "Emma Visser", "sent", 245_500, 200, 1, -2],
  [42, "New front door", "Daan Smit", "accepted", 189_000, 260, 4, null],
  [41, "Shed foundation", "Femke Jansen", "declined", 96_000, 330, 2, null],
  [40, "Window frames", "Tom de Groot", "accepted", 116_000, 420, 3, null],
  [39, "Hallway flooring", "Sarah Koster", "draft", 138_000, 480, 0, null],
];

export function demoQuotes(filter: QuoteStatus | "all"): { quotes: QuoteListItem[]; counts: Record<QuoteStatus, number>; summary: QuoteSummary } {
  const all: QuoteListItem[] = QUOTES.map(([number, title, customerName, status, totalMinor, h, viewCount, valid]) => ({
    id: `q${number}`,
    number,
    title,
    customerName,
    status,
    totalMinor,
    currencyCode: "EUR",
    createdAt: ago(h),
    statusChangedAt: ago(h),
    viewCount,
    validUntil: valid === null ? null : day(valid),
  }));
  const counts = { draft: 0, sent: 0, accepted: 0, declined: 0 } as Record<QuoteStatus, number>;
  for (const q of all) counts[q.status]++;
  const open = all.filter((q) => q.status === "sent");
  return {
    quotes: filter === "all" ? all : all.filter((q) => q.status === filter),
    counts,
    summary: {
      draftCount: counts.draft,
      openCount: open.length,
      openTotalMinor: open.reduce((a, q) => a + q.totalMinor, 0),
      wonMonthCount: 3,
      wonMonthTotalMinor: 615_000,
      currencyCode: "EUR",
    },
  };
}

type I = [number | null, string, string, InvoiceListItem["status"], number, number, number | null, number];
const INVOICES: I[] = [
  // number, title, customer, status, total, hours ago, due in (days), paid
  [null, "Hallway flooring", "Sarah Koster", "draft", 138_000, 3, null, 0],
  [21, "Roof repair", "Mark Peters", "sent", 310_000, 40, 12, 0],
  [20, "New front door", "Daan Smit", "sent", 189_000, 100, 2, 60_000],
  [19, "Gutter cleaning", "Tom de Groot", "sent", 98_000, 400, -9, 0],
  [18, "Window frames", "Tom de Groot", "sent", 116_000, 300, 0, 0],
  [17, "Tap replacement", "Emma Visser", "paid", 42_500, 200, null, 42_500],
  [16, "Kitchen cabinets", "Noor Hendriks", "paid", 268_000, 330, null, 268_000],
  [15, "Deck oiling", "Jan Bakker", "paid", 54_000, 600, null, 54_000],
  [14, "Boiler service", "Femke Jansen", "void", 18_500, 700, null, 0],
];

export function demoInvoices(filter: string, today: string): { invoices: InvoiceListItem[]; summary: InvoiceSummary } {
  const all: InvoiceListItem[] = INVOICES.map(([number, title, customerName, status, totalMinor, h, due, paidMinor], i) => ({
    id: `i${i}`,
    number,
    title,
    customerName,
    status,
    totalMinor,
    currencyCode: "EUR",
    dueDate: due === null ? null : day(due),
    createdAt: ago(h),
    paidMinor,
    creditedMinor: 0,
    creditFor: null,
  }));
  const unpaid = all.filter((x) => x.status === "sent");
  const overdue = unpaid.filter((x) => x.dueDate !== null && x.dueDate < today);
  const left = (x: InvoiceListItem) => x.totalMinor - x.paidMinor;
  const shown =
    filter === "all"
      ? all
      : filter === "overdue"
        ? overdue
        : all.filter((x) => x.status === filter);
  return {
    invoices: shown,
    summary: {
      draftCount: all.filter((x) => x.status === "draft").length,
      unpaidCount: unpaid.length,
      unpaidTotalMinor: unpaid.reduce((a, x) => a + left(x), 0),
      overdueCount: overdue.length,
      overdueTotalMinor: overdue.reduce((a, x) => a + left(x), 0),
      paidMonthCount: 2,
      paidMonthTotalMinor: 310_500,
      currencyCode: "EUR",
    },
  };
}

/** Older paid work, so the customer list has repeat customers and history. */
const PAST_PAID: Array<[string, number, number]> = [
  // customer, total, days ago
  ["Noor Hendriks", 412_000, 140],
  ["Noor Hendriks", 96_500, 260],
  ["Jan Bakker", 128_000, 90],
  ["Emma Visser", 61_000, 75],
  ["Mark Peters", 233_000, 180],
  ["Lisa de Vries", 158_000, 300],
  ["Femke Jansen", 74_000, 50],
];

const CONTACT_INFO: Record<string, [string | null, string | null, number]> = {
  // email, phone, added (days ago)
  "Sarah Koster": ["sarah.koster@example.com", "+31 6 1234 5678", 6],
  "Lisa de Vries": ["lisa@example.com", "+31 6 2345 6789", 320],
  "Jan Bakker": ["jan.bakker@example.com", null, 120],
  "Noor Hendriks": ["noor@example.com", "+31 6 3456 7890", 280],
  "Mark Peters": [null, "+31 6 4567 8901", 200],
  "Emma Visser": ["emma.visser@example.com", "+31 6 5678 9012", 95],
  "Daan Smit": ["daan@example.com", null, 14],
  "Femke Jansen": ["femke.jansen@example.com", "+31 6 6789 0123", 70],
  "Tom de Groot": ["tom@example.com", "+31 6 7890 1234", 22],
  "Ahmed Yilmaz": ["ahmed.yilmaz@example.com", "+31 6 8901 2345", 3],
};

export function demoCustomers(filter: CustomerFilter, today: string, search: string) {
  const id = (name: string) => `c-${name.toLowerCase().replace(/\s+/g, "-")}`;
  const contacts: Contact[] = Object.entries(CONTACT_INFO)
    .map(([name, [email, phone, added]]) => ({ id: id(name), name, email, phone, createdAt: ago(added * 24), updatedAt: ago(added * 24) }))
    .filter((c) => !search || `${c.name} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  const invoices: MoneyInvoice[] = [
    ...INVOICES.map(([, , customer, status, totalMinor, h, due, paidMinor]) => ({
      contactId: id(customer),
      status,
      totalMinor,
      paidMinor,
      creditedMinor: 0,
      creditFor: null,
      dueDate: due === null ? null : day(due),
      createdAt: ago(h),
    })),
    ...PAST_PAID.map(([customer, totalMinor, d]) => ({
      contactId: id(customer),
      status: "paid" as const,
      totalMinor,
      paidMinor: totalMinor,
      creditedMinor: 0,
      creditFor: null,
      dueDate: null,
      createdAt: ago(d * 24),
    })),
  ];
  const quotes: MoneyQuote[] = QUOTES.map(([, , customer, status, totalMinor, h]) => ({ contactId: id(customer), status, totalMinor, createdAt: ago(h) }));
  return buildCustomerList(contacts, invoices, quotes, today, filter);
}

type J = [string, string, JobListItem["status"], number | null, number, number | null, string | null];
const JOBS: J[] = [
  // title, customer, status, starts in (hours), length (hours), value, address
  ["Roof repair", "Mark Peters", "busy", -26, 40, 310_000, "Dorpsstraat 14, Utrecht"],
  ["New front door", "Daan Smit", "busy", -3, 8, 189_000, "Kanaalweg 3, Utrecht"],
  ["Window frames", "Tom de Groot", "planned", 20, 16, 116_000, "Lindelaan 8, Zeist"],
  ["Bathroom tiles, phase 1", "Lisa de Vries", "planned", 70, 24, 242_500, "Oudegracht 201, Utrecht"],
  ["Garden fence, 24 m", "Jan Bakker", "planned", 140, 10, 162_500, "Beukenlaan 22, Bunnik"],
  ["Check leaking gutter", "Femke Jansen", "planned", null, 2, null, "Molenweg 5, Houten"],
  ["Tap replacement", "Emma Visser", "done", -50, 3, 42_500, "Vinkenstraat 9, Utrecht"],
  ["Deck oiling", "Jan Bakker", "done", -120, 6, 54_000, "Beukenlaan 22, Bunnik"],
  ["Kitchen cabinets", "Noor Hendriks", "invoiced", -400, 30, 268_000, "Parkweg 40, De Bilt"],
  ["Boiler service", "Femke Jansen", "cancelled", -300, 2, 18_500, null],
];

export function demoJobs(filter: JobFilter, now: number) {
  const hour = (h: number) => new Date(Math.round((now + h * 3_600_000) / 1_800_000) * 1_800_000).toISOString();
  const all: JobListItem[] = JOBS.map(([title, customerName, status, starts, length, valueMinor, address], i) => ({
    id: `j${i}`,
    title,
    status,
    startsAt: starts === null ? null : hour(starts),
    endsAt: starts === null ? null : hour(starts + length),
    address,
    contactId: null,
    customerName,
    assignedTo: null,
    statusChangedAt: starts === null ? hour(-48) : hour(Math.min(starts + length, -2)),
    createdAt: hour(-500 + i),
    valueMinor,
  }));
  return buildJobList(all, filter, now);
}

/** One example customer's page: their quotes, invoices and jobs, added up. */
export function demoCustomerProfile(customerId: string, today: string, now: number) {
  const id = (name: string) => `c-${name.toLowerCase().replace(/\s+/g, "-")}`;
  const name = Object.keys(CONTACT_INFO).find((n) => id(n) === customerId) ?? "Tom de Groot";
  const [email, phone, added] = CONTACT_INFO[name];
  const invoices: ProfileInvoice[] = [
    ...INVOICES.flatMap(([number, title, customer, status, totalMinor, h, due, paidMinor], i) =>
      customer === name
        ? [{ id: `i${i}`, number, title, status, totalMinor, paidMinor, creditedMinor: 0, creditFor: null, dueDate: due === null ? null : day(due), createdAt: ago(h) }]
        : [],
    ),
    ...PAST_PAID.flatMap(([customer, totalMinor, d], i) =>
      customer === name
        ? [{ id: `p${i}`, number: 9 - i, title: "Earlier work", status: "paid" as const, totalMinor, paidMinor: totalMinor, creditedMinor: 0, creditFor: null, dueDate: null, createdAt: ago(d * 24) }]
        : [],
    ),
  ];
  const quotes: ProfileQuote[] = QUOTES.filter((q) => q[2] === name).map(([number, title, , status, totalMinor, h, viewCount]) => ({
    id: `q${number}`,
    number,
    title,
    status,
    totalMinor,
    createdAt: ago(h),
    statusChangedAt: ago(h),
    viewCount,
  }));
  const jobs: ProfileJob[] = JOBS.flatMap(([title, customer, status, starts], i) =>
    customer === name ? [{ id: `j${i}`, title, status, startsAt: starts === null ? null : new Date(now + starts * 3_600_000).toISOString(), createdAt: ago(500 - i) }] : [],
  );
  return {
    id: id(name),
    name,
    email,
    phone,
    since: ago(added * 24),
    profile: buildCustomerProfile(invoices, quotes, jobs, today, now),
  };
}

/** Example bookings around now: two to answer, a few confirmed, some done. */
export function demoBookings(now: number): Booking[] {
  const at = (h: number) => new Date(Math.round((now + h * 3_600_000) / 1_800_000) * 1_800_000).toISOString();
  const rows: Array<[string, number, number, Booking["status"], string | null, string | null]> = [
    // name, starts in (hours), length (hours), status, phone, message
    ["Ahmed Yilmaz", 26, 1, "requested", "+31 6 8901 2345", "Can you look at a leaking shower drain?"],
    ["Sarah Koster", 50, 1, "requested", "+31 6 1234 5678", "Measure the kitchen for new tiles."],
    ["Mark Peters", 2, 1, "confirmed", "+31 6 4567 8901", "Check the roof after the repair."],
    ["Emma Visser", 5, 0.5, "confirmed", "+31 6 5678 9012", null],
    ["Tom de Groot", 28, 1, "confirmed", "+31 6 7890 1234", "Window frames, final check."],
    ["Noor Hendriks", 75, 2, "confirmed", "+31 6 3456 7890", "Attic insulation: first visit."],
    ["Femke Jansen", -30, 1, "confirmed", "+31 6 6789 0123", null],
    ["Daan Smit", -54, 1, "cancelled", null, null],
  ];
  return rows
    .map(([name, h, len, status, phone, message], i) => ({
      id: `b${i}`,
      leadId: null,
      startsAt: at(h),
      endsAt: at(h + len),
      name,
      email: null,
      phone,
      message,
      status,
      createdAt: at(-48),
    }))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Example costs for the demo expenses page, this year. */
export function demoExpenses(today: string): ExpenseListItem[] {
  const d = (daysAgo: number) => new Date(Date.parse(`${today}T12:00:00Z`) - daysAgo * 86_400_000).toISOString().slice(0, 10);
  const rows: Array<[number, string, string, string, number, boolean]> = [
    // days ago, supplier, what, category, amount (cents, with VAT), receipt
    [1, "Tegelhuis Utrecht", "Wall tiles, 14 m²", "materials", 68_420, true],
    [2, "Shell", "Diesel", "vehicle", 9_150, true],
    [4, "Gamma", "Tile adhesive and grout", "materials", 12_380, false],
    [6, "KPN", "Phone and internet", "phone", 5_500, true],
    [9, "Hilti", "Diamond blade", "tools", 18_900, false],
    [12, "Q-Park", "Parking, Oudegracht", "travel", 1_840, true],
    [14, "Shell", "Diesel", "vehicle", 8_760, true],
    [21, "Tegelhuis Utrecht", "Floor tiles", "materials", 91_200, true],
    [33, "Adobe", "Software", "software", 2_419, true],
    [40, "Gamma", "Silicone, tape", "materials", 3_460, false],
    [48, "Allianz", "Business insurance", "insurance", 34_500, true],
    [62, "Shell", "Diesel", "vehicle", 9_420, true],
  ];
  return rows
    .filter(([ago]) => d(ago).slice(0, 4) === today.slice(0, 4))
    .map(([ago, supplier, description, category, amountMinor, hasReceipt], i) => ({
      id: `e${i}`,
      spentOn: d(ago),
      supplier,
      description,
      category,
      amountMinor,
      taxMinor: Math.round(amountMinor - amountMinor / 1.21),
      currencyCode: "EUR",
      hasReceipt,
    }));
}
