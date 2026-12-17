import type { LeadBoardData } from "@/modules/leads/board";

const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** Example pipeline for the public demo and design previews. Made-up people. */
export function demoBoardData(): LeadBoardData {
  return {
    currency: "EUR",
    won: { count: 3, valueMinor: 615_000 },
    lostCount: 4,
    leads: [
      { id: "b1", name: "Sarah Koster", company: null, message: "Can you redo our kitchen tiles? About 12 m².", source: "form", status: "new", createdAt: ago(2), valueMinor: null },
      { id: "b2", name: "Daan Willems", company: "Willems Bakery", message: "Shop floor needs new tiles before March.", source: "booking", status: "new", createdAt: ago(9), valueMinor: null },
      { id: "b3", name: "Noor Hassan", company: null, message: "Small bathroom, shower only.", source: "form", status: "new", createdAt: ago(30), valueMinor: null },
      { id: "b4", name: "Mark Peters", company: null, message: "Roof terrace, frost-proof tiles.", source: "manual", status: "contacted", createdAt: ago(50), valueMinor: null },
      { id: "b5", name: "Eva Jansen", company: "Jansen Rentals", message: "Three rental flats, same bathroom each.", source: "form", status: "contacted", createdAt: ago(76), valueMinor: 1_290_000 },
      { id: "b6", name: "Lisa de Vries", company: null, message: "Bathroom renovation, walk-in shower.", source: "form", status: "quoted", createdAt: ago(96), valueMinor: 485_000 },
      { id: "b7", name: "Ahmed Yilmaz", company: null, message: "Hallway and toilet.", source: "manual", status: "quoted", createdAt: ago(140), valueMinor: 126_000 },
      { id: "b8", name: "Tom Bakker", company: "Bakker & Zn", message: "Office kitchen splashback.", source: "booking", status: "quoted", createdAt: ago(170), valueMinor: 98_000 },
    ],
  };
}
