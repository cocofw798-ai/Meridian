/**
 * Example invoices per trade, for /templates/[slug] and to start the free
 * invoice maker from. Prices are examples only; people put in their own.
 */

import { lineId, type InvoiceDraft } from "@/modules/tools/invoice-draft";
import { MORE_TRADES } from "@/modules/tools/trades-more";

type SampleLine = [description: string, quantity: string, price: string, vat: string];

export type Trade = {
  slug: string;
  /** "Plumber" */
  name: string;
  /** "plumbers" */
  plural: string;
  intro: string;
  customer: string;
  lines: SampleLine[];
  notes: string;
  tips: string[];
};

const PAY = "Please pay within 14 days to the account below, mentioning the invoice number.\nIBAN: (your IBAN)";

const BASE_TRADES: Trade[] = [
  {
    slug: "plumber",
    name: "Plumber",
    plural: "plumbers",
    intro: "Call-outs, labour and parts on one clear invoice, so customers see what they pay for and pay without phoning you first.",
    customer: "J. de Vries",
    lines: [
      ["Call-out fee", "1", "65.00", "21"],
      ["Labour: replace leaking kitchen tap (hours)", "1.5", "55.00", "21"],
      ["Mixer tap", "1", "89.00", "21"],
      ["Fittings and sealant", "1", "12.50", "21"],
    ],
    notes: PAY,
    tips: [
      "Put labour and parts on separate lines. Customers question a single big number; they rarely question a tap with its price next to it.",
      "Give the call-out or emergency rate its own line, and agree it on the phone before you drive out.",
      "Write the job address when it isn't the billing address, for example for landlords and letting agents.",
      "Say how long you guarantee your work and the parts. It answers the question before it's asked.",
    ],
  },
  {
    slug: "electrician",
    name: "Electrician",
    plural: "electricians",
    intro: "Fault finding, installation and materials listed line by line, with room for the certificate or test report you hand over.",
    customer: "Bakkerij Smit",
    lines: [
      ["Inspection and fault finding", "1", "60.00", "21"],
      ["Install 4 double sockets (hours)", "3", "50.00", "21"],
      ["Double sockets and back boxes", "4", "14.00", "21"],
      ["Cable and consumables", "1", "25.00", "21"],
    ],
    notes: `${PAY}\nTest report handed over on completion.`,
    tips: [
      "Mention any certificate or test report you hand over, with its date. Customers and insurers ask for it later.",
      "Keep labour and materials apart, so a customer comparing quotes can see where the money goes.",
      "If you agreed a fixed price, show it as one line and keep the breakdown for your own records.",
      "Write the job address, especially for businesses with more than one location.",
    ],
  },
  {
    slug: "cleaner",
    name: "Cleaner",
    plural: "cleaners",
    intro: "One invoice a month for regular visits, with one-off extras like ovens and windows on their own lines.",
    customer: "M. Janssen",
    lines: [
      ["Weekly home clean, December (4 visits of 3 hours)", "12", "25.00", "21"],
      ["Oven clean (one-off)", "1", "45.00", "21"],
      ["Inside windows (one-off)", "1", "30.00", "21"],
    ],
    notes: `${PAY}\nVisits cancelled less than 24 hours ahead are charged in full.`,
    tips: [
      "Bill regular clients once a month and list the visit dates or the number of visits, so there's nothing to check.",
      "Say whether cleaning products are included. If the client provides them, write that too.",
      "Put extras like ovens, windows or carpets on their own line, so the regular price stays the same every month.",
      "Put your cancellation rule on the invoice. Having it in writing makes it easier to apply.",
    ],
  },
  {
    slug: "painter",
    name: "Painter and decorator",
    plural: "painters and decorators",
    intro: "Rooms, coats and materials spelled out, so the customer knows exactly what was done and what the paint cost.",
    customer: "A. Visser",
    lines: [
      ["Prepare and paint living room walls, 2 coats", "1", "420.00", "21"],
      ["Paint living room ceiling", "1", "160.00", "21"],
      ["Wall paint, 10 litres", "2", "58.00", "21"],
      ["Filler, tape and sundries", "1", "22.00", "21"],
    ],
    notes: `${PAY}\nColours used: walls (colour code), ceiling (colour code).`,
    tips: [
      "Name the rooms and the number of coats. \"Living room, 2 coats\" ends discussions before they start.",
      "List paint and materials separately from labour, or say clearly that they're included.",
      "Write down the colour codes you used. Customers love it when they need to touch up a wall a year later.",
      "For bigger jobs, ask for a deposit up front to cover materials.",
    ],
  },
  {
    slug: "gardener",
    name: "Gardener",
    plural: "gardeners",
    intro: "Hours, green waste and plants on one invoice, whether it's a one-off tidy-up or a regular visit.",
    customer: "Fam. Bos",
    lines: [
      ["Garden maintenance (hours)", "4", "35.00", "21"],
      ["Hedge trimming", "1", "75.00", "21"],
      ["Green waste removal", "1", "30.00", "21"],
      ["Lawn feed", "1", "18.50", "21"],
    ],
    notes: PAY,
    tips: [
      "For regular customers, list the visit dates and bill once a month or once a season.",
      "Give green waste removal its own line. It's a real cost, and customers accept it when they can see it.",
      "List plants, seed and feed with their prices, so the customer can tell labour from materials.",
      "Write the address of the garden if you work for landlords, associations or holiday homes.",
    ],
  },
  {
    slug: "carpenter",
    name: "Carpenter",
    plural: "carpenters",
    intro: "Made-to-measure work, fitting and timber on one invoice, with the deposit you took already taken into account.",
    customer: "L. Mulder",
    lines: [
      ["Made-to-measure shelving unit, making and fitting (hours)", "8", "45.00", "21"],
      ["Oak boards and fixings", "1", "240.00", "21"],
      ["Fit new internal door", "1", "120.00", "21"],
    ],
    notes: `${PAY}\nDeposit of €200 received on (date); still to pay: the total minus the deposit.`,
    tips: [
      "Ask for a deposit before you buy timber for made-to-measure work, and show it on the final invoice.",
      "Refer to the quote or drawing you agreed, so both of you know what was ordered.",
      "List timber, hinges and fittings separately from your hours.",
      "Note the finish (oiled, painted, untreated) so there's no confusion later.",
    ],
  },
  {
    slug: "roofer",
    name: "Roofer",
    plural: "roofers",
    intro: "Repairs, materials and access equipment clearly split, so a big roofing bill is easy to understand and to pay.",
    customer: "VvE Lindenhof",
    lines: [
      ["Replace broken roof tiles", "1", "280.00", "21"],
      ["Roof tiles", "12", "4.50", "21"],
      ["Repair lead flashing around chimney", "1", "150.00", "21"],
      ["Scaffold tower hire (days)", "3", "45.00", "21"],
    ],
    notes: `${PAY}\n10-year guarantee on the repair, not on storm damage.`,
    tips: [
      "Give scaffolding and access equipment their own line. It's often the part customers didn't expect.",
      "Take photos before and after. They help when a customer, landlord or insurer asks what was done.",
      "Say what your guarantee covers and for how long.",
      "If the weather moved the job, the dates on the invoice should be the days you actually worked.",
    ],
  },
  {
    slug: "handyman",
    name: "Handyman",
    plural: "handymen",
    intro: "Lots of small jobs, each on its own line, so a visit with five little fixes still adds up clearly.",
    customer: "R. Hendriks",
    lines: [
      ["Assemble wardrobe", "1", "70.00", "21"],
      ["Hang 3 shelves and a mirror", "1", "55.00", "21"],
      ["Fix sticking door", "1", "35.00", "21"],
      ["Wall plugs and screws", "1", "6.00", "21"],
    ],
    notes: PAY,
    tips: [
      "Give every small job its own line. A list of five fixes feels fair; one number for \"odd jobs\" doesn't.",
      "If you have a minimum charge or a call-out fee, put it on the invoice as its own line.",
      "Decide per job whether you charge by the hour or a fixed price, and write which it is.",
      "Small materials can go on one line. Anything bigger deserves its own.",
    ],
  },
  {
    slug: "photographer",
    name: "Photographer",
    plural: "photographers",
    intro: "Shoot, editing, prints and travel on one invoice, with the booking fee and usage rights written down.",
    customer: "Sanne & Tom",
    lines: [
      ["Wedding photography, full day", "1", "1650.00", "21"],
      ["Printed album, 30 pages", "1", "320.00", "21"],
      ["Travel (km)", "80", "0.35", "21"],
    ],
    notes: `${PAY}\nBooking fee of €400 received on (date). Photos for personal use; ask before using them commercially.`,
    tips: [
      "Ask for a booking fee to hold the date, and show it on the final invoice.",
      "Write down what the client may do with the photos (personal use, social media, commercial use).",
      "Say when and how the photos will be delivered, for example an online gallery within four weeks.",
      "Put travel on its own line, by the kilometre or as a fixed amount.",
    ],
  },
  {
    slug: "graphic-designer",
    name: "Graphic designer",
    plural: "graphic designers",
    intro: "Projects, rounds of changes and extra hours on one invoice, with a line about who owns the work.",
    customer: "Studio Noord",
    lines: [
      ["Logo design: 3 concepts, 2 rounds of changes", "1", "850.00", "21"],
      ["Business card design", "1", "150.00", "21"],
      ["Extra round of changes (hours)", "2", "60.00", "21"],
    ],
    notes: `${PAY}\nThe rights to the final logo pass to the client once this invoice is paid in full.`,
    tips: [
      "Refer to the quote or project name, so the client's bookkeeping can match it.",
      "Say when the rights to the work pass to the client, for example once the invoice is paid in full.",
      "Bill extra rounds of changes on a separate line, at the rate you agreed.",
      "Agree your payment term before you start, and repeat it on the invoice.",
    ],
  },
  {
    slug: "personal-trainer",
    name: "Personal trainer",
    plural: "personal trainers",
    intro: "Sessions, packages and plans on one invoice, with your cancellation rule where clients can't miss it.",
    customer: "K. Willems",
    lines: [
      ["Personal training sessions, 60 minutes", "8", "55.00", "21"],
      ["Training plan and nutrition guide", "1", "75.00", "21"],
    ],
    notes: `${PAY}\nSessions cancelled less than 24 hours ahead count as used.`,
    tips: [
      "List the number of sessions and the period they cover, or the session dates.",
      "Sell packages up front: bill a block of sessions before they start.",
      "Put your cancellation rule on the invoice, so it's in writing.",
      "VAT on sport and training differs per country. Check the rate that applies to you.",
    ],
  },
  {
    slug: "tiler",
    name: "Tiler",
    plural: "tilers",
    intro: "Prices per square metre, prep work and materials laid out clearly, so customers can check the maths themselves.",
    customer: "P. van Dijk",
    lines: [
      ["Remove old tiles", "1", "180.00", "21"],
      ["Tile bathroom walls (m²)", "18", "45.00", "21"],
      ["Tile bathroom floor (m²)", "5", "50.00", "21"],
      ["Tile adhesive and grout", "1", "85.00", "21"],
    ],
    notes: `${PAY}\nTiles used: (brand and reference), for repairs later.`,
    tips: [
      "Price per square metre and write the area you measured. Customers can check it themselves.",
      "Put removing old tiles and preparing walls on their own lines.",
      "Write down the tile brand and reference, so a broken tile can be replaced later.",
      "Say whether rubble and waste removal are included.",
    ],
  },
];

export const TRADES: Trade[] = [...BASE_TRADES, ...MORE_TRADES];

export function findTrade(slug: string): Trade | undefined {
  return TRADES.find((t) => t.slug === slug);
}

/** An invoice filled in with a trade's example lines. */
export function tradeDraft(t: Trade, issueDate: string, dueDate: string): InvoiceDraft {
  return {
    from: { name: `Your ${t.name.toLowerCase()} business`, details: "Street 1, 1234 AB City\nhello@yourbusiness.com\nVAT number: (yours)" },
    to: { name: t.customer, details: "Customer street 10\n1234 CD City" },
    number: "001",
    issueDate,
    dueDate,
    currency: "EUR",
    lines: t.lines.map(([description, quantity, price, vat]) => ({ id: lineId(), description, quantity, price, vat })),
    notes: t.notes,
    badge: true,
  };
}
