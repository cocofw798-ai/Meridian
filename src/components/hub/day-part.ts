export type DayPart = "morning" | "afternoon" | "evening";

export function dayPartFor(hour: number): DayPart {
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}
