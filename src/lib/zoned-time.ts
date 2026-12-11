/** Wall-clock times in a business's time zone, for date-time inputs ("2026-12-14T09:30"). */

function parts(ts: number, timeZone: string) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ts));
  const get = (type: string) => Number(p.find((x) => x.type === type)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** How far the zone's clock is ahead of UTC at that moment, in ms. */
function offsetAt(ts: number, timeZone: string): number {
  const x = parts(ts, timeZone);
  return Date.UTC(x.y, x.m - 1, x.d, x.h, x.mi, x.s) - Math.floor(ts / 1000) * 1000;
}

/** "2026-12-14T09:30" in the zone → ISO string in UTC. Null for anything else. */
export function zonedToUtc(local: string, timeZone: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(guess)) return null;
  let utc = guess - offsetAt(guess, timeZone);
  const again = offsetAt(utc, timeZone);
  if (guess - again !== utc) utc = guess - again;
  return new Date(utc).toISOString();
}

/** ISO moment → "2026-12-14T09:30" on the zone's clock. */
export function utcToZoned(iso: string, timeZone: string): string {
  const x = parts(new Date(iso).getTime(), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${x.y}-${pad(x.m)}-${pad(x.d)}T${pad(x.h)}:${pad(x.mi)}`;
}
