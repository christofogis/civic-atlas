// Shared, neutral formatting helpers. Keep wording descriptive and identical for everyone.
import { tr, locale } from "./lang.js";
export const STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho",
  IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina",
  ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas",
  UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia",
  WI: "Wisconsin", WY: "Wyoming", DC: "District of Columbia", PR: "Puerto Rico", GU: "Guam",
  VI: "U.S. Virgin Islands", AS: "American Samoa", MP: "Northern Mariana Islands",
};
// Spanish names where they differ from English (as used by the U.S. government in Spanish).
const STATE_NAMES_ES = {
  HI: "Hawái", LA: "Luisiana", NJ: "Nueva Jersey", NM: "Nuevo México", NY: "Nueva York", NC: "Carolina del Norte",
  ND: "Dakota del Norte", PA: "Pensilvania", SC: "Carolina del Sur", SD: "Dakota del Sur", WV: "Virginia Occidental",
  DC: "Distrito de Columbia", VI: "Islas Vírgenes de EE. UU.", AS: "Samoa Estadounidense", MP: "Islas Marianas del Norte",
};
export const stateName = (st) => tr(STATE_NAMES[st] ?? st, STATE_NAMES_ES[st] ?? STATE_NAMES[st] ?? st);
// Party as recorded, with the Spanish name when the site is in Spanish.
export const partyName = (p) => tr(p, { Democrat: "Demócrata", Republican: "Republicano", Independent: "Independiente", Libertarian: "Libertario" }[p] ?? p);
const TERRITORIES = new Set(["DC", "PR", "GU", "VI", "AS", "MP"]);

// A seat as [office, place]: cards show them on two lines so names line up across a row.
export function seatParts(s) {
  const state = stateName(s.state);
  if (s.chamber === "senate") return [tr("U.S. Senator", "Senado de EE. UU."), state];
  if (s.state === "PR") return [tr("Resident Commissioner", "Comisionado(a) Residente"), "Puerto Rico"];
  if (TERRITORIES.has(s.state)) return [tr("Delegate", "Delegado(a) ante la Cámara"), state];
  return [tr("U.S. Representative", "Cámara de Representantes de EE. UU."),
    s.district === 0 ? tr(`${state} at-large`, `${state}, distrito único`) : tr(`${state} District ${s.district}`, `${state}, distrito ${s.district}`)];
}
export const seatLabel = (s) => seatParts(s).join(", ");

// A plain date (YYYY-MM-DD) is shown as written. A timestamp (a roll call's voted_at) is shown as the
// day in Washington, where the vote was taken: a 9 p.m. Eastern vote is stored as the next day in UTC,
// and a 1 a.m. Eastern vote would read as the day before to a reader on Pacific time.
export const date = (d) =>
  d ? new Date(d.length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString(locale(), { year: "numeric", month: "short", day: "numeric", timeZone: d.length === 10 ? "UTC" : "America/New_York" }) : "";

// Shorter forms of a plain date (YYYY-MM-DD) in the same order as date(): month first in English
// ("Nov 19"), day first in Spanish ("19 nov"). Intl's own ranges and weekday forms add "de" in
// Spanish ("19 de nov"), so they're built here to match date() everywhere.
const ymd = (d) => {
  const x = new Date(`${d}T12:00:00Z`);
  return { x, day: x.getUTCDate(), year: x.getUTCFullYear(), mon: x.getUTCMonth(),
    m: x.toLocaleDateString(locale(), { month: "short", timeZone: "UTC" }).replace(".", "") };
};
const md = (p) => tr(`${p.m} ${p.day}`, `${p.day} ${p.m}`);
// "Nov 19" / "19 nov"
export const dayMonth = (d) => (d ? md(ymd(d)) : "");
// "Thursday, Nov 19" / "jueves, 19 nov" (style "short": "Thu, Nov 19" / "jue, 19 nov")
export const weekdayDate = (d, style = "long") => {
  if (!d) return "";
  const p = ymd(d);
  return `${p.x.toLocaleDateString(locale(), { weekday: style, timeZone: "UTC" }).replace(".", "")}, ${md(p)}`;
};
// "Nov 16–22, 2026" / "16–22 nov 2026"; across months "Nov 30 – Dec 6, 2026" / "30 nov – 6 dic 2026".
// { year: false } leaves the year off.
export function dateRange(a, z, { year = true } = {}) {
  if (!z || z === a) return year ? date(a) : dayMonth(a);
  const p = ymd(a), q = ymd(z);
  const sameMonth = p.mon === q.mon && p.year === q.year;
  const y = year ? q.year : null;
  if (p.year !== q.year && year) return `${date(a)} – ${date(z)}`;
  return tr(
    `${sameMonth ? `${p.m} ${p.day}–${q.day}` : `${md(p)} – ${md(q)}`}${y ? `, ${y}` : ""}`,
    `${sameMonth ? `${p.day}–${q.day} ${q.m}` : `${md(p)} – ${md(q)}`}${y ? ` ${y}` : ""}`);
}

// A timestamp's day in Washington, as YYYY-MM-DD (never slice an ISO timestamp: that is the UTC day).
export const easternDay = (ts) => (ts ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts)) : "");

export const money = (n) =>
  n == null ? "—" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const billLabel = (b) => {
  const t = { hr: "H.R.", s: "S.", hres: "H.Res.", sres: "S.Res.", hjres: "H.J.Res.", sjres: "S.J.Res.", hconres: "H.Con.Res.", sconres: "S.Con.Res." };
  return `${t[b.bill_type] ?? b.bill_type} ${b.number}`;
};

export function ordinal(n) {
  if (tr("en", "es") === "es") return `${n}.º`;
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// A party's badge: its letter and color kind (D blue, R red, everyone else neutral grey). One rule
// for every badge on the site: federal records ("Democrat"), parties as a state publishes them
// ("Democratic-Farmer-Labor") and as the Secretary of State prints them on results ("Dem").
export function partyBadge(party) {
  if (!party) return null;
  if (party === "Dem" || /^Democra/.test(party)) return { letter: "D", kind: "d" };
  if (party === "Rep" || /^Republican/.test(party)) return { letter: "R", kind: "r" };
  if (party === "Non" || party === "Nonpartisan") return { letter: "NP", kind: "other" };
  return { letter: party[0].toUpperCase(), kind: "other" };
}

// "R-TX-19", "D-CA", "I-VT": party initial, state, and House district (none for senators,
// delegates or at-large seats). Same form for everyone.
export function partyTag(p) {
  const party = partyBadge(p.party)?.letter ?? "?";
  const district = p.chamber === "house" && p.district > 0 && !TERRITORIES.has(p.state) ? `-${p.district}` : "";
  return `${party}-${p.state}${district}`;
}

// "Committee on Commerce, Science, and Transportation" -> "Commerce, Science, and Transportation"
// for tight lists; the full official name stays on the committee's own page.
export const shortCommittee = (name) => String(name ?? "").replace(/^(House |Senate |Joint )?(Select |Special |Permanent Select )?Committee on (the )?/i, "").replace(/^(House|Senate) /, "");
