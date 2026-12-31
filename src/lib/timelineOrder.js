// Order within the timeline: by ET day, then by the moment itself (a vote at 11:25 PM ET is 04:25 UTC
// the next day, so a UTC time of day sorted it before the afternoon). Untimed entries: noon for what's
// scheduled ahead, end of the day for what happened (vetoes, new laws, decisions).
export function sortKey(e) {
  if (e.at) return new Date(e.at).getTime();
  const [y, m, d] = e.day.split("-").map(Number);
  return Date.UTC(y, m - 1, d, e.ahead ? 17 : 28, 59);
}

// The home page's lead item, by a fixed rule (Methods, "The first item on the home page"): from the latest day
// with an entry, the one furthest along this list. Ties go to the entry with more bills, then the later one.
export const STEP = { law: 7, override: 6, vetoed: 5, court: 4, billVote: 3, vote: 2, other: 1 };
export function leadEntry(past) {
  if (!past?.length) return null;
  const day = past.reduce((d, e) => (e.day > d ? e.day : d), "");
  const size = (e) => e.members?.length ?? 1;
  return past.filter((e) => e.day === day)
    .sort((a, z) => (STEP[z.step] ?? 0) - (STEP[a.step] ?? 0) || size(z) - size(a) || sortKey(z) - sortKey(a) || String(a.key).localeCompare(String(z.key)))[0];
}
