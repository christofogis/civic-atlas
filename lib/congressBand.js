// Which Congress the home page's band is about, and in which state (src/components/home/CongressBand.jsx):
//   ending  the last 30 days of a Congress, until noon Eastern on January 3 of an odd year
//   did     the 60 days after that: the finished Congress is the fuller record while the new one starts
//   sofar   the rest of the time: the Congress now meeting
// Worked out from the clock only, so nothing needs changing when a Congress ends.
import { congressOn } from "./congress.js";
import { congressEnds } from "./whatNext.js";

const DAY = 86_400_000;
const etDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
// Noon Eastern on Jan 3 (20th Amendment). January is always standard time, five hours behind UTC.
export const congressEndsAt = (c) => Date.parse(`${congressEnds(c)}T17:00:00Z`);

// The Congress in office at a moment. congressOn() goes by date; until noon on Jan 3 the old one is still in office.
export function congressAt(now = new Date()) {
  const c = congressOn(etDay(new Date(now)));
  return new Date(now).getTime() < congressEndsAt(c - 1) ? c - 1 : c;
}

export function congressBand(now = new Date()) {
  const t = new Date(now).getTime(), today = etDay(new Date(now));
  const c = congressAt(now);
  const daysLeft = Math.round((Date.parse(congressEnds(c)) - Date.parse(today)) / DAY);
  if (daysLeft <= 30) return { state: "ending", congress: c, ends: congressEnds(c), daysLeft };
  if (t - congressEndsAt(c - 1) < 60 * DAY) return { state: "did", congress: c - 1, ends: congressEnds(c - 1) };
  return { state: "sofar", congress: c, ends: congressEnds(c) };
}

// Laws by subject from public/data/congress/<n>.json: every law with a subject, so each count matches the
// topic page it opens; `naming` is how many of them only name something or mint a coin or medal. Ordered by
// the laws that do more than that, then by name, as on the Congress page.
export function lawsByArea(laws) {
  const m = new Map();
  for (const l of laws ?? []) {
    if (!l.area) continue;
    const r = m.get(l.area) ?? { area: l.area, total: 0, naming: 0 };
    r.total += 1;
    if (l.naming) r.naming += 1;
    m.set(l.area, r);
  }
  return [...m.values()].sort((a, z) => (z.total - z.naming) - (a.total - a.naming) || a.area.localeCompare(z.area));
}
