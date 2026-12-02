// Chamber medians for the "At a glance" comparisons on member pages: bills introduced, bills that
// became law, time in Congress and reported stock transactions. Pure functions;
// scripts/data/member-medians.mjs reads the public tables and writes public/data/member-medians.json,
// so a member page loads one small file instead of every member's records.
//
// Rules (the same for every member; described on /methods#medians):
// - Bills: per Congress and chamber, over voting members who held a seat in that chamber for at least
//   180 days of that Congress (counted to today for the Congress in session). A member with no bills
//   counts as zero. Chamber is the bill's chamber (H.R./H.Res. etc. House; S. etc. Senate).
// - Time in Congress and stock transactions: over voting members serving today, by their chamber.
//   Time counts every term in either chamber up to today. Transactions are those reported since 2025;
//   a member with no reports counts as zero.
// - Delegates and the Resident Commissioner are not counted, as with the vote and money medians.
import { median, TERRITORIES } from "./moneyCompare.js";

const DAY = 86400000;
const days = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY));
const minDate = (a, b) => (a < b ? a : b);
const maxDate = (a, b) => (a > b ? a : b);
const billChamber = (type) => (String(type).toLowerCase().startsWith("h") ? "house" : "senate");
export const MIN_DAYS_IN_CONGRESS = 180;

// Days a member spent in `chamber` during one Congress (to `today` at most).
function daysIn(terms, chamber, c, today) {
  const end = minDate(c.end_date, today);
  return terms.filter((t) => t.chamber === chamber)
    .reduce((n, t) => n + days(maxDate(t.start_date, c.start_date), minDate(t.end_date, end)), 0);
}

// Total days served in Congress, either chamber, up to today. Overlapping terms (a House member
// sworn into the Senate before the House term ends) count once.
export function serviceDays(terms, today) {
  const spans = terms.map((t) => [t.start_date, minDate(t.end_date, today)]).filter(([a, b]) => a < b).sort((x, y) => (x[0] < y[0] ? -1 : 1));
  let total = 0, cur = null;
  for (const [a, b] of spans) {
    if (cur && a <= cur[1]) cur[1] = maxDate(cur[1], b);
    else { if (cur) total += days(cur[0], cur[1]); cur = [a, b]; }
  }
  return cur ? total + days(cur[0], cur[1]) : total;
}

export function buildMemberMedians({ today, builtAt, congresses, terms, seats, billStats, laws, trades }) {
  const byMember = new Map();
  for (const t of terms) { if (!byMember.has(t.bioguide_id)) byMember.set(t.bioguide_id, []); byMember.get(t.bioguide_id).push(t); }
  const voting = (t) => !(t.chamber === "house" && TERRITORIES.has(t.state));

  const bills = [];
  for (const c of congresses.filter((x) => x.start_date <= today && x.number >= 118)) {
    for (const chamber of ["house", "senate"]) {
      const members = [...byMember.entries()]
        .filter(([, ts]) => ts.some((t) => t.chamber === chamber && voting(t) && t.start_date < c.end_date && t.end_date > c.start_date))
        .filter(([, ts]) => daysIn(ts.filter(voting), chamber, c, today) >= MIN_DAYS_IN_CONGRESS)
        .map(([id]) => id);
      if (!members.length) continue;
      const introduced = new Map(billStats.filter((b) => b.congress === c.number && b.chamber === chamber).map((b) => [b.bioguide_id, Number(b.sponsored) || 0]));
      const enacted = new Map();
      for (const l of laws) if (Number(l.congress) === c.number && billChamber(l.bill_type) === chamber) enacted.set(l.sponsor_bioguide_id, (enacted.get(l.sponsor_bioguide_id) ?? 0) + 1);
      bills.push({
        congress: c.number, chamber, members: members.length,
        introduced: median(members.map((id) => introduced.get(id) ?? 0)),
        became_law: median(members.map((id) => enacted.get(id) ?? 0)),
      });
    }
  }

  const tradeCount = new Map(trades.map((t) => [t.bioguide_id, Number(t.trades) || 0]));
  const serving = {};
  for (const chamber of ["house", "senate"]) {
    const ids = seats.filter((s) => s.seat_status === "serving" && s.chamber === chamber && voting(s)).map((s) => s.bioguide_id);
    serving[chamber] = {
      members: ids.length,
      service_days: median(ids.map((id) => serviceDays(byMember.get(id) ?? [], today))),
      trades_since_2025: median(ids.map((id) => tradeCount.get(id) ?? 0)),
    };
  }
  return { builtAt, asOf: today, minDaysInCongress: MIN_DAYS_IN_CONGRESS, bills, serving };
}

// Years and months from a number of days ("12 years, 4 months"), by calendar-average month.
export function yearsMonths(d) {
  const months = Math.floor(d / 30.4375);
  return { years: Math.floor(months / 12), months: months % 12 };
}
