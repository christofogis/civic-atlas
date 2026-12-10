// The /votes search: reading the URL's filters, turning them into the arguments of the database's
// search_votes() function, and the CSV columns for a list of roll calls and for one roll call's
// members. Pure functions, so Node tests can import them.
import { easternDay } from "./format.js";
import { votePath } from "./votePaths.js";

export const PAGE = 50;
export const OUTCOMES = ["passed", "failed"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (s) => DAY.test(s ?? "") && !Number.isNaN(new Date(`${s}T12:00:00Z`).getTime()) ? s : "";

// URL search params -> the filters as the page holds them (all strings; "" = not set). Anything
// that isn't a valid value is dropped rather than sent to the database.
export function readFilters(params) {
  const get = (k) => (typeof params?.get === "function" ? params.get(k) : params?.[k]) ?? "";
  const chamber = ["house", "senate"].includes(get("chamber")) ? get("chamber") : "";
  const congress = /^\d{2,3}$/.test(get("congress")) ? get("congress") : "";
  let from = validDay(get("from")), to = validDay(get("to"));
  if (from && to && from > to) [from, to] = [to, from];
  return { chamber, congress, from, to, outcome: OUTCOMES.includes(get("outcome")) ? get("outcome") : "",
    area: String(get("area")).slice(0, 120), q: String(get("q")).replace(/\s+/g, " ").trim().slice(0, 200) };
}

// Filters -> search_votes() arguments (null where not set), for one page of results.
export function searchArgs(f, page = 0) {
  return {
    p_chamber: f.chamber || null, p_congress: f.congress ? Number(f.congress) : null,
    p_from: f.from || null, p_to: f.to || null, p_outcome: f.outcome || null, p_area: f.area || null,
    p_q: f.q || null, p_limit: PAGE, p_offset: page * PAGE,
  };
}

// The filters back into the query string (only those set), in a fixed order.
export function filterParams(f) {
  const out = {};
  for (const k of ["chamber", "congress", "from", "to", "outcome", "area", "q"]) if (f[k]) out[k] = f[k];
  return out;
}

const bill = (v) => (v.bill_type ? `${String(v.bill_type).toUpperCase()} ${v.bill_number}` : "");

// One row per roll call. `origin` ("https://civic-atlas.example") makes the vote-page link absolute.
export const voteListColumns = (origin = "") => [
  ["Date (Washington time)", (v) => easternDay(v.voted_at)], ["Chamber", (v) => v.chamber], ["Congress", (v) => v.congress],
  ["Session", (v) => v.session], ["Roll call number", (v) => v.roll_number], ["Question (as the clerk worded it)", (v) => v.question],
  ["Description (as the clerk worded it)", (v) => v.description], ["Result (as the clerk worded it)", (v) => v.result],
  ["Required", (v) => v.required], ["Yea/Aye", (v) => v.yea_total], ["Nay/No", (v) => v.nay_total],
  ["Present", (v) => v.present_total], ["Not Voting", (v) => v.not_voting_total],
  ["Bill", bill], ["Bill title", (v) => v.bill_title], ["Policy area", (v) => v.policy_area],
  ["Vote page", (v) => `${origin}${votePath(v)}`], ["Source", (v) => v.source_url],
];

// One row per member on one roll call: the vote's identity, then the member as the clerk recorded them.
export const memberPositionColumns = (vote) => [
  ["Date (Washington time)", () => easternDay(vote.voted_at)], ["Chamber", () => vote.chamber], ["Congress", () => vote.congress],
  ["Session", () => vote.session], ["Roll call number", () => vote.roll_number], ["Question", () => vote.question],
  ["Bioguide ID", (r) => r.bioguide_id], ["Member", (r) => r.name], ["Party (as recorded)", (r) => r.party_at_vote],
  ["State (as recorded)", (r) => r.state_at_vote], ["Position (as recorded)", (r) => r.position], ["Source", () => vote.source_url],
];
