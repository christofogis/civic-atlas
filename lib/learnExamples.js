// "See it live" on the Learn pages: one real record for each concept, chosen by a fixed rule that
// looks only at dates, procedure and counts, never at party, sponsor or subject, so no example is
// hand-picked. Pure functions (no database); scripts/data/learn-examples.mjs feeds them rows and
// writes public/data/learn-examples.json. Each rule is described in words in RULES, which the pages
// show next to the example.
import { voteKind } from "../src/lib/voteKind.js";
import { currentRoles, isChamberPost } from "./leadership.js";
import { billName } from "./billTitles.js";

const DAY = 86400000;
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
// Ties on the same date go to the lower bill type and number, so the same rows always give the same pick.
const billOrder = (a, b) => (b.congress - a.congress) || a.bill_type.localeCompare(b.bill_type) || a.number - b.number;
// Bills and joint resolutions: the measures that need both chambers and the President to become law.
export const LAW_TYPES = ["hr", "s", "hjres", "sjres"];
const lawSeq = (b) => Number(/(\d+)\s*$/.exec(b.law_number ?? "")?.[1] ?? 0);

// Only what a page shows about a bill.
export const billRef = (b) => b && ({
  congress: b.congress, bill_type: b.bill_type, number: b.number, title: billName(b) ?? null,
  ...Object.fromEntries(["introduced_date", "passed_house_date", "passed_senate_date", "became_law_date", "law_number", "latest_action_date", "latest_action_text"]
    .filter((k) => b[k] != null).map((k) => [k, b[k]])),
});
export const voteRef = (v) => v && ({
  vote_id: v.vote_id, chamber: v.chamber, voted_at: v.voted_at, question: v.question, description: v.description ?? null,
  result: v.result, required: v.required ?? null, vote_type: v.vote_type ?? null, yea_total: v.yea_total, nay_total: v.nay_total,
  source_url: v.source_url, bill_congress: v.bill_congress ?? null, bill_type: v.bill_type ?? null, bill_number: v.bill_number ?? null,
});

// The most recent bill that became law: latest enactment date, then the highest public law number
// (laws signed the same day are numbered in order).
export function latestLaw(bills) {
  return [...(bills ?? [])].filter((b) => b.became_law_date)
    .sort((a, b) => b.became_law_date.localeCompare(a.became_law_date) || lawSeq(b) - lawSeq(a) || billOrder(a, b))[0] ?? null;
}

// The most recent bill that passed one chamber at least `minDays` ago and then stopped: the other
// chamber hasn't passed or rejected it, it wasn't sent to the President, and its latest recorded
// action is within `graceDays` of passing (the other chamber receiving it and referring it to a
// committee, which happens in the following days).
export function stalledAfterOneChamber(bills, today, { minDays = 90, graceDays = 14 } = {}) {
  const cutoff = addDays(today, -minDays);
  const rows = (bills ?? []).filter((b) => LAW_TYPES.includes(b.bill_type)).map((b) => {
    const house = b.passed_house_date, senate = b.passed_senate_date;
    if (!!house === !!senate) return null;
    if (b.failed_house_date || b.failed_senate_date || b.presented_date || b.became_law_date || b.vetoed_date) return null;
    const passed = house ?? senate;
    if (passed > cutoff) return null;
    if (!b.latest_action_date || b.latest_action_date > addDays(passed, graceDays)) return null;
    return { b, passed, chamber: house ? "house" : "senate" };
  }).filter(Boolean);
  rows.sort((x, y) => y.passed.localeCompare(x.passed) || billOrder(x.b, y.b));
  return rows[0] ? { ...rows[0].b, passed_chamber: rows[0].chamber, passed_date: rows[0].passed } : null;
}

// Which kind of roll call a vote is, for the vote explainer. Built on voteKind (the labels every
// vote table shows), so the explainer and the tables never disagree.
export function voteCategory(v) {
  const k = voteKind(v);
  const q = String(v.question ?? "");
  if (/Objections of the President|Notwithstanding/i.test(q)) return "veto_override";
  if (/^On Motion to Suspend the Rules/i.test(q)) return "suspension";
  // Cloture at the 60-vote threshold (legislation); cloture on nominations needs a simple majority.
  if (k.kind === "cloture") return v.required === "3/5" ? "cloture" : null;
  if (k.kind === "nomination") return "confirmation";
  // A simple-majority final passage: the House's ordinary passage votes and the Senate's "1/2" ones.
  // A simple-majority final passage of a bill or joint resolution: the House's ordinary passage votes and the Senate's "1/2" ones.
  if (k.kind === "passage" && LAW_TYPES.includes(v.bill_type) && (v.chamber === "house" || v.required === "1/2")) return "majority_passage";
  return null;
}
export const VOTE_CATEGORIES = ["majority_passage", "suspension", "cloture", "confirmation", "veto_override"];

// The most recent roll call of each category (latest time, then the higher vote_id).
export function latestVotesByCategory(votes) {
  const out = Object.fromEntries(VOTE_CATEGORIES.map((c) => [c, null]));
  for (const v of votes ?? []) {
    const c = voteCategory(v);
    if (!c) continue;
    const cur = out[c];
    if (!cur || v.voted_at > cur.voted_at || (v.voted_at === cur.voted_at && String(v.vote_id) > String(cur.vote_id))) out[c] = v;
  }
  return out;
}

// The most recent bill that passed the House with no House roll call on its passage in our records:
// passed by voice vote or unanimous consent, so no member's position is on record. `votes` are House
// roll calls tied to bills.
export function latestHousePassageWithoutRollCall(bills, votes) {
  const recorded = new Set((votes ?? []).filter((v) => v.chamber === "house" && v.bill_type && ["majority_passage", "suspension", "veto_override"].includes(voteCategory(v)))
    .map((v) => `${v.bill_congress}-${v.bill_type}-${v.bill_number}`));
  return [...(bills ?? [])].filter((b) => LAW_TYPES.includes(b.bill_type) && b.passed_house_date && !recorded.has(`${b.congress}-${b.bill_type}-${b.number}`))
    .sort((a, b) => b.passed_house_date.localeCompare(a.passed_house_date) || billOrder(a, b))[0] ?? null;
}

// The bill in the given Congress that the most organizations reported lobbying on (bill_lobbying_totals.clients).
export function mostLobbied(rows, congress) {
  return [...(rows ?? [])].filter((r) => r.congress === congress && r.clients > 0)
    .sort((a, b) => b.clients - a.clients || billOrder(a, b))[0] ?? null;
}

// The most recent committee meeting that has already taken place (not canceled or postponed).
export function latestCommitteeMeeting(meetings, nowIso) {
  return [...(meetings ?? [])].filter((m) => m.meeting_at && m.meeting_at <= nowIso && !/cancel|postpon/i.test(m.status ?? ""))
    .sort((a, b) => b.meeting_at.localeCompare(a.meeting_at) || String(a.event_id).localeCompare(String(b.event_id)))[0] ?? null;
}

// The five core posts of each chamber, the same for both parties' sides; /leadership lists the rest.
const CORE_POSTS = ["Speaker of the House", "House Majority Leader", "House Minority Leader", "House Majority Whip", "House Minority Whip",
  "President Pro Tempore of the Senate", "Senate Majority Leader", "Senate Minority Leader", "Senate Majority Whip", "Senate Minority Whip"];

// The core chamber leadership posts held today, in the fixed order the Leadership page uses.
export function chamberLeaders(roles, people, today) {
  const byId = new Map((people ?? []).map((p) => [p.bioguide_id, p]));
  return currentRoles(roles, today).filter((r) => isChamberPost(r) && CORE_POSTS.includes(r.title))
    .sort((a, b) => CORE_POSTS.indexOf(a.title) - CORE_POSTS.indexOf(b.title)).map((r) => ({
    chamber: r.chamber, title: r.title, bioguide_id: r.bioguide_id,
    name: byId.get(r.bioguide_id)?.name ?? null, party: byId.get(r.bioguide_id)?.party ?? null,
  }));
}

// The rules in words, shown beside each example (English, Spanish).
export const RULES = {
  law: ["The most recent bill in our records that became law.", "El proyecto más reciente en nuestros registros que se convirtió en ley."],
  stalled: ["The most recent bill that passed one chamber at least 90 days ago and has had no recorded action since the other chamber received it.",
    "El proyecto más reciente que se aprobó en una cámara hace al menos 90 días y no ha tenido ninguna acción registrada desde que la otra cámara lo recibió."],
  weekly: ["This week's bill, chosen each week by a fixed rule.", "El proyecto de la semana, elegido cada semana con una regla fija."],
  vote: ["The most recent roll call of each kind in our records.", "La votación nominal más reciente de cada tipo en nuestros registros."],
  voice: ["The most recent bill that passed the House with no roll call on its passage.", "El proyecto más reciente que se aprobó en la Cámara sin votación nominal sobre su aprobación."],
  lobbying: ["The bill in the current Congress that the most organizations reported lobbying on.", "El proyecto del Congreso actual sobre el que más organizaciones informaron cabildeo."],
  meeting: ["The most recent committee meeting in our records.", "La reunión de comité más reciente en nuestros registros."],
  leaders: ["Everyone who holds a chamber leadership post today.", "Todas las personas que hoy ocupan un cargo de liderazgo de cámara."],
};

// The whole file from the rows the script reads.
export function buildLearnExamples({ today, now, congress, laws, onceBills, housePassed, votes, lobbying, meetings, roles, people, lobbyBills }) {
  const law = latestLaw(laws);
  const stalled = stalledAfterOneChamber(onceBills, today);
  const voice = latestHousePassageWithoutRollCall(housePassed, votes);
  // In the first weeks of a new Congress no report names its bills yet: fall back to the previous one.
  const lob = mostLobbied(lobbying, congress) ?? mostLobbied(lobbying, congress - 1);
  const lobBill = lob && (lobbyBills ?? []).find((b) => b.congress === lob.congress && b.bill_type === lob.bill_type && b.number === lob.number);
  const byKind = latestVotesByCategory(votes);
  const meeting = latestCommitteeMeeting(meetings, now);
  return {
    today,
    congress,
    law: billRef(law),
    stalled: stalled && { ...billRef(stalled), passed_chamber: stalled.passed_chamber, passed_date: stalled.passed_date },
    voice: billRef(voice),
    votes: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, voteRef(v)])),
    lobbying: lob && { ...(billRef(lobBill) ?? { congress: lob.congress, bill_type: lob.bill_type, number: lob.number, title: null }), clients: lob.clients },
    meeting: meeting && { event_id: meeting.event_id, chamber: meeting.chamber, meeting_at: meeting.meeting_at, title: meeting.title,
      meeting_type: meeting.meeting_type ?? null, committee_ids: meeting.committee_ids ?? [], source_url: meeting.source_url ?? null },
    leaders: chamberLeaders(roles, people, today),
  };
}
