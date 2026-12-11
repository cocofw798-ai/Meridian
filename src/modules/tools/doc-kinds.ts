/** The words that differ between the free invoice, quote and receipt makers. */
export type DocKind = "invoice" | "quote" | "receipt";

export type KindText = {
  kind: DocKind;
  /** "Invoice": the heading on the paper and the file name. */
  title: string;
  lower: string;
  storageKey: string;
  customer: string;
  firstDate: string;
  /** Null: the receipt has one date. */
  secondDate: string | null;
  secondDateDays: number;
  notesHeading: string;
  notesSection: string;
  notesLabel: string;
  notesHint: string;
  notesPlaceholder: string;
  totalLabel: string;
  next: string;
  preview: string;
  badge: string;
  pitchTitle: string;
  pitchBody: string;
  stamp: string | null;
};

export const KINDS: Record<DocKind, KindText> = {
  invoice: {
    kind: "invoice",
    title: "Invoice",
    lower: "invoice",
    storageKey: "meridian-invoice-maker",
    customer: "Bill to",
    firstDate: "Invoice date",
    secondDate: "Due date",
    secondDateDays: 14,
    notesHeading: "Payment details",
    notesSection: "How to pay",
    notesLabel: "Payment details and notes",
    notesHint: "Your IBAN, when to pay, or anything else the customer should know.",
    notesPlaceholder: "Please pay within 14 days.\nIBAN: NL00 BANK 0123 4567 89",
    totalLabel: "Total",
    next: "Next invoice",
    preview: "See invoice",
    badge: "Made with Meridian, the free invoice maker",
    pitchTitle: "Send it as a link instead of a PDF?",
    pitchBody: "With a free Meridian account you see when it's opened, customers pay by scanning a QR code, and paid invoices are ticked off for you.",
    stamp: null,
  },
  quote: {
    kind: "quote",
    title: "Quote",
    lower: "quote",
    storageKey: "meridian-quote-maker",
    customer: "Quote for",
    firstDate: "Quote date",
    secondDate: "Valid until",
    secondDateDays: 30,
    notesHeading: "Notes and terms",
    notesSection: "Notes and terms",
    notesLabel: "Notes and terms",
    notesHint: "What's included, when you can start, and how long the price holds.",
    notesPlaceholder: "Price includes materials and cleaning up.\nWe can start within 2 weeks of your yes.",
    totalLabel: "Total",
    next: "Next quote",
    preview: "See quote",
    badge: "Made with Meridian, the free quote maker",
    pitchTitle: "Let customers say yes with one tap?",
    pitchBody: "With a free Meridian account you send the quote as a link, see when it's opened, and the customer accepts it on their phone. Then it becomes the invoice.",
    stamp: null,
  },
  receipt: {
    kind: "receipt",
    title: "Receipt",
    lower: "receipt",
    storageKey: "meridian-receipt-maker",
    customer: "Received from",
    firstDate: "Date paid",
    secondDate: null,
    secondDateDays: 0,
    notesHeading: "Payment",
    notesSection: "Payment",
    notesLabel: "How it was paid",
    notesHint: "Cash, card or bank transfer, and anything else to note.",
    notesPlaceholder: "Paid in cash. Thank you!",
    totalLabel: "Total paid",
    next: "Next receipt",
    preview: "See receipt",
    badge: "Made with Meridian, the free receipt maker",
    pitchTitle: "Get paid and ticked off automatically?",
    pitchBody: "With a free Meridian account customers pay invoices by scanning a QR code, and you see at a glance who has paid.",
    stamp: "Paid",
  },
};
