import { locale, tr } from "./lang.js";

// Clock times in Eastern Time, the same way everywhere: "4:07 PM ET" in English, "4:07 p. m. (hora
// del Este)" in Spanish (the format MeetingList and the vote pages already use).
const ET = "America/New_York";
// Browsers print Spanish times as "4:07 p.m."; the site writes "4:07 p. m." everywhere, held together with
// no-break spaces so a phone never splits it over two lines. English comes back unchanged.
export const esClock = (s) => tr(s, String(s).replace(/\s*([ap])\.?\s*m\.?(?![a-z])/i, (_, x) => `\u00a0${x.toLowerCase()}.\u00a0m.`));
export const clockOf = (d, timeZone = ET) => esClock(new Date(d).toLocaleTimeString(locale(), { timeZone, hour: "numeric", minute: "2-digit" }));
export const etClockOf = (d) => clockOf(d);

// A clock time as a schedule prints it ("10:00 AM", "02:30 PM ET"), in the page's language. Anything
// that isn't a clock time ("TBA", "Upon adjournment") comes back as printed. A 24-hour time ("09:30", as the
// county's agenda file stores it) becomes a 12-hour one.
export function clockText(t) {
  const h24 = String(t ?? "").trim().match(/^([01]\d|2[0-3]):(\d{2})$/);
  if (h24) return esClock(`${((+h24[1] + 11) % 12) + 1}:${h24[2]} ${+h24[1] < 12 ? "AM" : "PM"}`);
  const m = String(t ?? "").trim().replace(/\s*ET$/i, "").match(/^0?(\d{1,2}):(\d{2})\s*([AP])\.?\s*M\.?$/i);
  if (!m) return String(t ?? "").trim();
  const pm = m[3].toUpperCase() === "P";
  return esClock(`${+m[1]}:${m[2]} ${pm ? "PM" : "AM"}`);
}
export const etSuffix = () => tr(" ET", " (hora del Este)");
