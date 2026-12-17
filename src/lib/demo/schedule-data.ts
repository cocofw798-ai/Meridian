import type { CalEntry, CalTone } from "@/components/schedule/schedule-view";
import { addDays, mondayOf } from "@/lib/cal";

/**
 * Made-up jobs and bookings around today, for the public demo. Nothing here
 * is read from or written to a database.
 */
type Row = [dayOffset: number, start: string, end: string, title: string, customer: string, tone: CalTone, who: "sam" | "joris" | null];

const ROWS: Row[] = [
  [-9, "08:00", "12:00", "Kitchen tiles", "Sarah Koster", "invoiced", "sam"],
  [-8, "09:30", "15:00", "Bathroom floor", "Lisa de Vries", "invoiced", "joris"],
  [-6, "13:00", "17:00", "Shower niche", "Noor Hassan", "done", "sam"],
  [-5, "10:00", "11:00", "Site visit", "Daan Willems", "booking", null],
  [-3, "08:00", "16:00", "Hallway and toilet", "Ahmed Yilmaz", "done", "joris"],
  [-2, "09:00", "12:30", "Splashback", "Tom Bakker", "done", "sam"],
  [-1, "14:00", "15:00", "Measure up", "Eva Jansen", "booking", null],
  [0, "08:00", "12:00", "Bathroom renovation, day 1", "Lisa de Vries", "busy", "sam"],
  [0, "10:30", "11:30", "Site visit", "Mark Peters", "booking", null],
  [0, "13:00", "16:30", "Grout and seal", "Tom Bakker", "planned", "joris"],
  [0, "07:30", "09:00", "Pick up tiles", "Supplier", "done", "joris"],
  [1, "08:00", "16:00", "Bathroom renovation, day 2", "Lisa de Vries", "planned", "sam"],
  [1, "15:00", "16:00", "Quote visit", "Femke Smit", "booking", null],
  [2, "09:00", "13:00", "Roof terrace tiles", "Mark Peters", "planned", "joris"],
  [3, "08:00", "17:00", "Three rental flats, flat 1", "Eva Jansen", "planned", "sam"],
  [3, "10:00", "12:00", "Repair cracked tile", "Noor Hassan", "planned", "joris"],
  [4, "08:00", "17:00", "Three rental flats, flat 2", "Eva Jansen", "planned", "sam"],
  [6, "11:00", "12:00", "Site visit", "Ruben Vos", "booking", null],
  [8, "08:30", "14:00", "Shop floor", "Daan Willems", "planned", "joris"],
  [10, "09:00", "16:00", "Office kitchen", "Tom Bakker", "planned", "sam"],
  [13, "10:00", "11:00", "Measure up", "Iris Mulder", "booking", null],
  [16, "08:00", "15:00", "Wet room", "Femke Smit", "planned", "joris"],
  [20, "09:00", "12:00", "Balcony", "Ruben Vos", "planned", "sam"],
];

const PEOPLE = { sam: "Sam Koster", joris: "Joris Bakker" };
const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export function demoSchedule(today: string) {
  const all: Array<CalEntry & { who: string | null }> = ROWS.map(([off, s, e, title, customer, tone, who], i) => ({
    id: `d${i}`,
    kind: tone === "booking" ? "booking" : "job",
    day: addDays(today, off),
    startMin: min(s),
    endMin: min(e),
    title,
    customer,
    href: "#",
    tone,
    assignee: who ? PEOPLE[who] : null,
    who,
  }));
  const week = mondayOf(today);
  return {
    all,
    people: Object.entries(PEOPLE).map(([id, name]) => ({ id, name })),
    weekCount: all.filter((e) => e.day >= week && e.day < addDays(week, 7)).length,
    unscheduled: [
      { id: "u1", title: "Garden path", href: "#" },
      { id: "u2", title: "Fix loose skirting", href: "#" },
    ],
  };
}
