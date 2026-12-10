// "Everything <member> did on this bill" (/member/:id/bill/:congress/:type/:number): one dated list,
// the same template for every member and party. Pure functions: reading a search like
// "Schiff S.J.Res. 221" as a member plus a bill, and lining up the dated records (sponsorship,
// cosponsorship, committee referral and report dates, floor remarks, roll calls) in order. Nothing
// here labels, compares or summarizes: a row says what the record says, with its date.
import { parseBillQuery, queryWords } from "./suggest.js";
import { easternDay } from "./format.js";

// Words people put around a name and a bill number that carry no meaning here.
const FILLER = new Set(["on", "and", "for", "bill", "vote", "votes", "record", "the", "of", "in"]);

// "Schiff S.J.Res. 221", "S.J.Res. 221 Schiff", "Ro Khanna H.R. 1", "Booker's S. 5" -> { name, ref }, or null
// when the text isn't one name plus one bill number with its type ("Schiff 221" is ambiguous: no type).
export function parseMemberBillQuery(q) {
  const tokens = String(q ?? "").trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return null;
  const clean = (list) => list.map((t) => t.replace(/['’]s$/i, "")).filter((t) => !FILLER.has(t.toLowerCase().replace(/[^a-z]/g, "")));
  const name = (list) => {
    const words = clean(list);
    const text = words.join(" ");
    return queryWords(text).join("").length >= 2 && !parseBillQuery(text) ? text : null;
  };
  for (let n = 1; n <= 4 && n < tokens.length; n++) {
    const tail = parseBillQuery(tokens.slice(-n).join(" "));
    if (tail?.bill_type) { const nm = name(tokens.slice(0, -n)); if (nm) return { name: nm, ref: { bill_type: tail.bill_type, number: tail.number } }; }
    const head = parseBillQuery(tokens.slice(0, n).join(" "));
    if (head?.bill_type) { const nm = name(tokens.slice(n)); if (nm) return { name: nm, ref: { bill_type: head.bill_type, number: head.number } }; }
  }
  return null;
}

// The bill part of such a query in a form the bill search reads ("sjres" 221 -> "SJRES 221"; the capital
// matters for a bare "S").
export const billQueryText = (ref) => `${String(ref.bill_type).toUpperCase()} ${ref.number}`;

// The member-and-bill pairs to offer for a "name + bill" search: members (best matches first) times the
// bills with that number (newest Congress first), a few of each. Whether the member took part is
// for the page to show; a pair is offered whenever the member and the bill both exist.
export function memberBillPairs(members, bills, { maxMembers = 3, max = 6 } = {}) {
  const out = [];
  for (const m of (members ?? []).slice(0, maxMembers)) for (const b of bills ?? []) {
    if (out.length < max) out.push({ m, b });
  }
  return out;
}

// What each kind of row is, in the order same-day rows are listed: the bill's own events first, then
// the member's, remarks before votes (a debate comes before its vote).
export const KIND_ORDER = ["introduced", "referred", "reported", "sponsor", "cosponsored", "withdrawn", "remarks", "vote"];

// The ledger. Inputs (all plain rows from the database):
//   bill      { introduced_date, sponsor_bioguide_id, reported_date, ... }
//   cosponsor { sponsored_date, withdrawn_date, is_original } or null
//   referrals [{ committee_id, name, first_activity_date, activities }]
//   turns     [{ granule_id, seq, record_date, chamber, page, source_url, word_count }]   floor remarks by this member
//   votes     [{ vote_id, voted_at, ... }]   every roll call on the bill, any member
//   positions Map(vote_id -> position)   this member's recorded positions
// Returns { entries, undated, noPosition } : entries oldest first (undated ones last), and the number
// of roll calls on the bill in which this member has no recorded position.
export function buildLedger({ memberId, bill, cosponsor = null, referrals = [], turns = [], votes = [], positions = new Map() }) {
  const out = [];
  const add = (kind, scope, date, key, data) => out.push({ kind, scope, date: date || null, id: `e-${kind}-${key}`, data });
  add("introduced", "bill", bill?.introduced_date, "bill", {});
  for (const r of referrals) add("referred", "bill", r.first_activity_date, r.committee_id, r);
  if (bill?.reported_date) add("reported", "bill", bill.reported_date, "bill", {});
  if (bill?.sponsor_bioguide_id === memberId) add("sponsor", "member", bill.introduced_date, "bill", {});
  if (cosponsor) {
    add("cosponsored", "member", cosponsor.sponsored_date, "bill", { original: !!cosponsor.is_original });
    if (cosponsor.withdrawn_date) add("withdrawn", "member", cosponsor.withdrawn_date, "bill", {});
  }
  const seen = new Set();
  for (const t of turns) {
    const k = `${t.granule_id}-${t.page ?? ""}-${t.seq ?? ""}`;
    if (seen.has(k)) continue;
    seen.add(k);
    add("remarks", "member", t.record_date, k.replace(/[^A-Za-z0-9-]/g, "_"), t);
  }
  let noPosition = 0;
  for (const v of votes) {
    const p = positions.get(v.vote_id);
    if (p == null) { noPosition++; continue; }
    add("vote", "member", easternDay(v.voted_at), v.vote_id, { ...v, position: p });
  }
  const rank = (e) => KIND_ORDER.indexOf(e.kind);
  const at = (e) => (e.kind === "vote" ? e.data.voted_at : "");
  out.sort((a, b) => (a.date === null) - (b.date === null) || String(a.date).localeCompare(String(b.date)) || rank(a) - rank(b)
    || at(a).localeCompare(at(b)) || a.id.localeCompare(b.id));
  return { entries: out, undated: out.filter((e) => e.date === null).length, noPosition };
}
