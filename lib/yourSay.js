// The "Your say" block on a member page: when this seat is next on the ballot, the primary date,
// and who has filed. Pure functions here; the component is src/components/YourSay.jsx.
import { ballotYearFor, generalElectionDate } from "./upForElection.js";

// Where a serving member's seat stands, from the current term's dates.
// termEnds: when this term ends. decides: the general election whose winner holds the seat after it
// (held = already happened, the term just hasn't ended yet). next: the next general election the seat
// is on the ballot for, which is `decides` unless that one is already held.
export function seatElections(seat, today, years = { house: 2, senate: 6 }) {
  const year = ballotYearFor(seat);
  if (!year) return null;
  const date = generalElectionDate(year);
  const held = date < today;
  const nextYear = held ? year + (seat.chamber === "senate" ? years.senate : years.house) : year;
  return { termEnds: seat.end_date, decides: { year, date, held }, next: { year: nextYear, date: generalElectionDate(nextYear) } };
}

// Primary date entry for a state in the primaries file, for an election year. Only the file's own
// cycle has dates; any other year reads as "not set yet", linked to the state's election office.
export function primaryFor(file, state, year) {
  const e = file?.states?.[state];
  if (!e) return null;
  return { source: e.source, checked: e.checked, type: e.type ?? null, note: e.note ?? null,
    date: file.cycle === year ? e.date ?? null : null };
}

// Party as filed with the FEC ("DEMOCRATIC PARTY") to the site's letters; everything else is "other".
export function filedLetter(party) {
  const p = String(party ?? "").toUpperCase();
  if (p.startsWith("DEMOCRAT")) return "D";
  if (p.startsWith("REPUBLICAN")) return "R";
  return "other";
}

// Filed candidates for one seat counted by party letter, D, R, other (always all three keys).
export function countByParty(list) {
  const out = { D: 0, R: 0, other: 0 };
  for (const c of list ?? []) out[filedLetter(c.party)]++;
  return out;
}

// How each party's leaders are chosen: one wording for both parties and both chambers, with the
// primary sources behind it.
export const LEADER_SOURCES = {
  senateDemocrats: "https://www.democrats.senate.gov/rules-for-the-democratic-conference",
  senateRepublicans: "https://www.republican.senate.gov/wp-content/uploads/2025/05/119NewRulesTemp.pdf",
  speaker: "https://www.congress.gov/crs-product/R44243",
};
