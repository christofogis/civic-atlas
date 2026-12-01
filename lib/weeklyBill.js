// "This week's bill": one bill a week, picked by a fixed rule from the floor record, with no
// editorial choice. Pure functions over rows the site already reads (bills milestone dates, roll
// calls linked to bills), so the pick is computed when a page loads and needs no job or table.
// /methods#weekly-bill explains the rule in words; keep the two in step.
//
// The rule:
//   Weeks run Monday to Sunday (dates as Congress records them; a roll call's day is its Eastern day).
//   Only completed weeks have a pick, so a week's pick doesn't change while the week is under way.
//   Eligible: bills and joint resolutions (H.R., S., H.J.Res., S.J.Res.: the measures that can
//     become law) with at least one recorded roll call on passage by the end of the week, so there
//     is a recorded vote to show. Simple and concurrent resolutions are left out: the House adopts
//     several "rules" for debate by roll call nearly every week.
//   Ranked by what happened to it that week, highest first:
//     1. became law, or was vetoed
//     2. passed its second chamber
//     3. passed its first chamber on a roll call that week
//     4. failed a passage roll call that week
//   Ties: more roll calls on it that week first, then measure type (H.R., S., H.J.Res., S.J.Res.),
//   then lower number.
//   A week with no eligible bill has no pick; the page then shows the most recent week that has one.
import { voteKind } from "../src/lib/voteKind.js";

export const TYPES = ["hr", "s", "hjres", "sjres"];
export const TIERS = ["law", "second", "first", "failed"];
const DAY = 864e5;

export const easternDay = (ts) => (ts ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts)) : null);
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);

// Monday of the week a YYYY-MM-DD falls in.
export function weekOf(ymd) {
  const d = new Date(`${ymd}T12:00:00Z`);
  return addDays(ymd, -((d.getUTCDay() + 6) % 7));
}
export const weekEnd = (monday) => addDays(monday, 6);

// The Monday of the last week that has ended by `today` (YYYY-MM-DD, Eastern).
export const lastCompletedWeek = (today) => addDays(weekOf(today), -7);

// Mondays from `from` through `to` (both Mondays), newest first.
export function weeksBetween(from, to) {
  const out = [];
  for (let w = to; w >= from; w = addDays(w, -7)) out.push(w);
  return out;
}

export const billKey = (b) => `${b.congress}-${b.bill_type}-${b.number}`;
const voteKey = (v) => `${v.bill_congress}-${v.bill_type}-${v.bill_number}`;
export const isPassageVote = (v) => voteKind(v).kind === "passage";
const failedResult = (v) => /fail|defeated|rejected|not (agreed|passed)|sustained/i.test(String(v.result ?? ""));
const inWeek = (d, mon) => Boolean(d) && d >= mon && d <= weekEnd(mon);

// What happened to one bill in the week starting `mon`, or null if it isn't eligible.
// votes: roll calls on this bill (any date).
export function weekEvent(b, votes, mon) {
  if (!TYPES.includes(b.bill_type)) return null;
  const end = weekEnd(mon);
  const dated = (votes ?? []).map((v) => ({ ...v, day: easternDay(v.voted_at) })).filter((v) => v.day && v.day <= end);
  const passage = dated.filter(isPassageVote);
  if (!passage.length) return null;
  const thisWeek = dated.filter((v) => v.day >= mon);
  const passageThisWeek = passage.filter((v) => v.day >= mon);

  const ph = b.passed_house_date ?? null, ps = b.passed_senate_date ?? null;
  const passedBy = (d) => Boolean(d) && d <= end;
  let tier = null;
  if (inWeek(b.became_law_date, mon) || inWeek(b.vetoed_date, mon)) tier = "law";
  else if (passedBy(ph) && passedBy(ps) && inWeek(ph > ps ? ph : ps, mon)) tier = "second";
  else {
    // First chamber: passed this week, the other chamber hadn't passed it by the week's end, and a
    // passage roll call in that chamber on that day.
    for (const ch of ["house", "senate"]) {
      const d = ch === "house" ? ph : ps, other = ch === "house" ? ps : ph;
      if (inWeek(d, mon) && !passedBy(other) && passageThisWeek.some((v) => v.chamber === ch && v.day === d && !failedResult(v))) { tier = "first"; break; }
    }
    if (!tier && passageThisWeek.some(failedResult)) tier = "failed";
  }
  if (!tier) return null;

  // The roll call the story asks about: the latest passage roll call by the week's end (for a law,
  // the last chamber's passage vote or a veto override).
  const vote = [...passage].sort((a, z) => String(z.voted_at).localeCompare(String(a.voted_at)))[0];
  // For the top tier, which of the two happened (a veto and a law can't both fall in one week).
  const outcome = tier === "law" ? (inWeek(b.became_law_date, mon) ? "law" : "vetoed") : tier;
  return { tier, outcome, rank: TIERS.indexOf(tier), rollCalls: thisWeek.length, vote_id: vote.vote_id };
}

const typeOrder = (t) => TYPES.indexOf(t);
export function compareCandidates(a, z) {
  return a.rank - z.rank || z.rollCalls - a.rollCalls || typeOrder(a.bill.bill_type) - typeOrder(z.bill.bill_type)
    || Number(a.bill.number) - Number(z.bill.number) || Number(a.bill.congress) - Number(z.bill.congress);
}

// Every eligible bill for the week starting `mon`, best first.
export function rankWeek(bills, votes, mon) {
  const byBill = new Map();
  for (const v of votes ?? []) {
    if (!v.bill_type) continue;
    const k = voteKey(v);
    if (!byBill.has(k)) byBill.set(k, []);
    byBill.get(k).push(v);
  }
  const out = [];
  for (const b of bills ?? []) {
    const e = weekEvent(b, byBill.get(billKey(b)), mon);
    if (e) out.push({ bill: b, ...e });
  }
  return out.sort(compareCandidates);
}

// [{ week, end, pick, candidates }] for each completed week from `from` to `to` (Mondays), newest
// first. `pick` is null for a week where nothing qualified.
export function weeklyPicks(bills, votes, { from, to }) {
  return weeksBetween(weekOf(from), weekOf(to)).map((week) => {
    const candidates = rankWeek(bills, votes, week);
    return { week, end: weekEnd(week), pick: candidates[0] ?? null, candidates: candidates.length };
  });
}

// The pick to show as "this week's": the newest week in `picks` that has one. `latest` is the last
// completed week, so the page can say when that week had no pick.
export function currentPick(picks) {
  return picks.find((p) => p.pick) ?? null;
}

// The window of dates whose milestones or roll calls can matter for the weeks from..to.
export const windowDates = (from, to) => ({ from: weekOf(from), to: weekEnd(weekOf(to)) });
