// Order within the timeline: by ET day, then by the moment itself (a vote at 11:25 PM ET is 04:25 UTC
// the next day, so a UTC time of day sorted it before the afternoon). Untimed entries: noon for what's
// scheduled ahead, end of the day for what happened (vetoes, new laws, decisions).
export function sortKey(e) {
  if (e.at) return new Date(e.at).getTime();
  const [y, m, d] = e.day.split("-").map(Number);
  return Date.UTC(y, m - 1, d, e.ahead ? 17 : 28, 59);
}
