import type { SearchResult } from "@/modules/search/types";

/** Made-up records the demo's quick search finds. Nothing is read from a database. */
export const DEMO_SEARCH: SearchResult[] = [
  { kind: "customer", id: "c1", title: "Sarah Koster", subtitle: "sarah@example.com", number: null, status: null, totalMinor: null, currencyCode: null },
  { kind: "customer", id: "c2", title: "Lisa de Vries", subtitle: "06 1234 5678", number: null, status: null, totalMinor: null, currencyCode: null },
  { kind: "customer", id: "c3", title: "Tom Bakker", subtitle: "Bakker Kantoren", number: null, status: null, totalMinor: null, currencyCode: null },
  { kind: "lead", id: "l1", title: "Sarah Koster", subtitle: "Can you redo our kitchen tiles?", number: null, status: "new", totalMinor: null, currencyCode: null },
  { kind: "lead", id: "l2", title: "Mark Peters", subtitle: "Roof terrace, frost-proof tiles", number: null, status: "contacted", totalMinor: null, currencyCode: null },
  { kind: "quote", id: "q1", title: "Bathroom renovation", subtitle: "Lisa de Vries", number: 41, status: "sent", totalMinor: 485_000, currencyCode: "EUR" },
  { kind: "quote", id: "q2", title: "Kitchen tiles", subtitle: "Sarah Koster", number: 42, status: "draft", totalMinor: 214_000, currencyCode: "EUR" },
  { kind: "quote", id: "q3", title: "Roof repair", subtitle: "Mark Peters", number: 40, status: "accepted", totalMinor: 310_000, currencyCode: "EUR" },
  { kind: "invoice", id: "i1", title: "Office kitchen splashback", subtitle: "Tom Bakker", number: 12, status: "sent", totalMinor: 98_000, currencyCode: "EUR" },
  { kind: "invoice", id: "i2", title: "Bathroom floor", subtitle: "Lisa de Vries", number: 11, status: "paid", totalMinor: 172_000, currencyCode: "EUR" },
];
