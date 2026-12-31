// "This week's bill": one bill a week, picked by a fixed rule from the floor record, with no
// editorial choice. Pure functions over bill milestone dates and roll calls linked to bills; the
// picks are worked out by scripts/data/weekly-bill.mjs after each bills or votes ingest and
// published as public/data/weekly-bill.json, which the pages read.
// /methods#weekly-bill explains the rule in words; keep the two in step.
//
// The rule:
//   Weeks run Saturday to Friday (dates as Congress records them; a roll call's day is its Eastern day),
//   so a week's pick is ready on Saturday morning: Congress rarely votes on weekends.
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
//   A bill that was already an earlier week's pick is skipped; the next one in the order is picked.
//   A week with no eligible bill has no pick; the page then shows the most recent week that has one.
//   Because of the skip, picks are worked out in order from the first week of coverage.
import { voteKind } from "../src/lib/voteKind.js";

export const TYPES = ["hr", "s", "hjres", "sjres"];
export const TIERS = ["law", "second", "first", "failed"];
const DAY = 864e5;

export const easternDay = (ts) => (ts ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts)) : null);
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);

// Saturday that starts the week a YYYY-MM-DD falls in.
export function weekOf(ymd) {
  const d = new Date(`${ymd}T12:00:00Z`);
  return addDays(ymd, -((d.getUTCDay() + 1) % 7));
}
export const weekEnd = (monday) => addDays(monday, 6);

// The Monday of the last week that has ended by `today` (YYYY-MM-DD, Eastern).
export const lastCompletedWeek = (today) => addDays(weekOf(today), -7);

// Week starts (Saturdays) from `from` through `to`, newest first.
export function weeksBetween(from, to) {
  const out = [];
  for (let w = to; w >= from; w = addDays(w, -7)) out.push(w);
  return out;
}

export const billKey = (b) => `${b.congress}-${b.bill_type}-${b.number}`;
const voteKey = (v) => `${v.bill_congress}-${v.bill_type}-${v.bill_number}`;
export const isPassageVote = (v) => voteKind(v).kind === "passage";
const failedResult = (v) => /fail|defeated|rejected|not (agreed|passed)|sustained/i.test(String(v.result ?? ""));
const inWeek = (d, start) => Boolean(d) && d >= start && d <= weekEnd(start);

// What happened to one bill in the week starting `start`, or null if it isn't eligible.
// votes: roll calls on this bill (any date); `day` is used if already set (see prepare()).
export function weekEvent(b, votes, start) {
  if (!TYPES.includes(b.bill_type)) return null;
  const end = weekEnd(start);
  const dated = (votes ?? []).map((v) => (v.day ? v : { ...v, day: easternDay(v.voted_at) })).filter((v) => v.day && v.day <= end);
  // A vote on text the other chamber had replaced by the week's end isn't a vote on this bill (lib/earlierText.js).
  const passage = dated.filter((v) => isPassageVote(v) && !(v.changed_on && v.changed_on <= end));
  if (!passage.length) return null;
  const thisWeek = dated.filter((v) => v.day >= start);
  const passageThisWeek = passage.filter((v) => v.day >= start);

  const ph = b.passed_house_date ?? null, ps = b.passed_senate_date ?? null;
  const passedBy = (d) => Boolean(d) && d <= end;
  let tier = null;
  if (inWeek(b.became_law_date, start) || inWeek(b.vetoed_date, start)) tier = "law";
  else if (passedBy(ph) && passedBy(ps) && inWeek(ph > ps ? ph : ps, start)) tier = "second";
  else {
    // First chamber: passed this week, the other chamber hadn't passed it by the week's end, and a
    // passage roll call in that chamber on that day.
    for (const ch of ["house", "senate"]) {
      const d = ch === "house" ? ph : ps, other = ch === "house" ? ps : ph;
      if (inWeek(d, start) && !passedBy(other) && passageThisWeek.some((v) => v.chamber === ch && v.day === d && !failedResult(v))) { tier = "first"; break; }
    }
    if (!tier && passageThisWeek.some(failedResult)) tier = "failed";
  }
  if (!tier) return null;

  // The roll call the story asks about: the latest passage roll call by the week's end (for a law,
  // the last chamber's passage vote or a veto override).
  const vote = [...passage].sort((a, z) => String(z.voted_at).localeCompare(String(a.voted_at)))[0];
  // For the top tier, which of the two happened (a veto and a law can't both fall in one week).
  const outcome = tier === "law" ? (inWeek(b.became_law_date, start) ? "law" : "vetoed") : tier;
  return { tier, outcome, rank: TIERS.indexOf(tier), rollCalls: thisWeek.length, vote_id: vote.vote_id };
}

const typeOrder = (t) => TYPES.indexOf(t);
export function compareCandidates(a, z) {
  return a.rank - z.rank || z.rollCalls - a.rollCalls || typeOrder(a.bill.bill_type) - typeOrder(z.bill.bill_type)
    || Number(a.bill.number) - Number(z.bill.number) || Number(a.bill.congress) - Number(z.bill.congress);
}

// Roll calls grouped by bill with their Eastern day worked out once, and for each week the bills
// that had a milestone or a passage roll call in it (the only ones that can rank that week).
export function prepare(bills, votes) {
  const byBill = new Map();
  for (const v of votes ?? []) {
    if (!v.bill_type) continue;
    const k = voteKey(v);
    if (!byBill.has(k)) byBill.set(k, []);
    byBill.get(k).push({ ...v, day: easternDay(v.voted_at) });
  }
  const byWeek = new Map();
  const add = (d, b) => {
    if (!d) return;
    const w = weekOf(d);
    if (!byWeek.has(w)) byWeek.set(w, new Set());
    byWeek.get(w).add(b);
  };
  for (const b of bills ?? []) {
    if (!TYPES.includes(b.bill_type)) continue;
    for (const k of ["became_law_date", "vetoed_date", "passed_house_date", "passed_senate_date"]) add(b[k], b);
    for (const v of byBill.get(billKey(b)) ?? []) if (isPassageVote(v)) add(v.day, b);
  }
  return { byBill, byWeek };
}

// Every eligible bill for the week starting `start`, best first (before skipping earlier picks).
export function rankWeek(bills, votes, start, prepared = prepare(bills, votes)) {
  const out = [];
  for (const b of prepared.byWeek.get(start) ?? []) {
    const e = weekEvent(b, prepared.byBill.get(billKey(b)), start);
    if (e) out.push({ bill: b, ...e });
  }
  return out.sort(compareCandidates);
}

// [{ week, end, pick, candidates }] for each completed week from `from` to `to`, newest first.
// `pick` is null for a week where nothing qualified. Worked out oldest first, because a bill
// already picked in an earlier week is skipped: `from` should be the first week of coverage.
export function weeklyPicks(bills, votes, { from, to }) {
  const prepared = prepare(bills, votes);
  const picked = new Set();
  const out = [];
  for (const week of weeksBetween(weekOf(from), weekOf(to)).reverse()) {
    const ranked = rankWeek(bills, votes, week, prepared);
    const pick = ranked.find((c) => !picked.has(billKey(c.bill))) ?? null;
    if (pick) picked.add(billKey(pick.bill));
    out.push({ week, end: weekEnd(week), pick, candidates: ranked.length });
  }
  return out.reverse();
}

// The pick to show as "this week's": the newest week in `picks` that has one.
export function currentPick(picks) {
  return picks.find((p) => p.pick) ?? null;
}

// The window of dates whose milestones or roll calls can matter for the weeks from..to.
export const windowDates = (from, to) => ({ from: weekOf(from), to: weekEnd(weekOf(to)) });
