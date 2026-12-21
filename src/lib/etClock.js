import { locale, tr } from "./lang.js";

// Clock times in Eastern Time, the same way everywhere: "4:07 PM ET" in English, "4:07 p. m. (hora
// del Este)" in Spanish (the format MeetingList and the vote pages already use).
const ET = "America/New_York";
export const etClockOf = (d) => new Date(d).toLocaleTimeString(locale(), { timeZone: ET, hour: "numeric", minute: "2-digit" });

// A clock time as a schedule prints it ("10:00 AM", "02:30 PM ET"), in the page's language. Anything
// that isn't a clock time ("TBA", "Upon adjournment") comes back as printed.
export function clockText(t) {
  const m = String(t ?? "").trim().replace(/\s*ET$/i, "").match(/^0?(\d{1,2}):(\d{2})\s*([AP])\.?\s*M\.?$/i);
  if (!m) return String(t ?? "").trim();
  const pm = m[3].toUpperCase() === "P";
  return tr(`${+m[1]}:${m[2]} ${pm ? "PM" : "AM"}`, `${+m[1]}:${m[2]} ${pm ? "p. m." : "a. m."}`);
}
export const etSuffix = () => tr(" ET", " (hora del Este)");
