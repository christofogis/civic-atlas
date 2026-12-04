import { billName } from "./billTitles.js";
// "Their words and their votes" (member pages) and "How members voted at each stage" (bill pages).
// Pure functions shared by the ingest (scripts/ingest/floor-debates.mjs), the site and the tests.
// Nothing here compares a member's words with their votes or labels a pattern; it only lines up
// dated records for the reader. Described on /methods#words-and-votes.

// Which votes count as passage or adoption, as the clerk worded the question. This is the set the
// "What each side said on the floor" section reads (unchanged).
export function isPassageQuestion(chamber, q) {
  const s = String(q ?? "");
  return chamber === "house"
    ? /^(On Passage|On Motion to Suspend the Rules and Pass|On Motion to Suspend the Rules and Agree|On Agreeing to the (Concurrent |Joint )?Resolution|On Motion to (Suspend the Rules and )?Concur|Passage, Objections)/i.test(s)
    : /^(On Passage of the Bill|On the Joint Resolution|On the Concurrent Resolution|On the Motion to Concur|On the Motion \(Motion to Concur|On Overriding the Veto|On the Motion \(Motion to Override|Passage, Objections)/i.test(s);
}

// Passage-type votes for the speaking-turn index and the member section: the passage questions
// above plus a conference report's adoption.
export function isPassageType(chamber, q) {
  if (isPassageQuestion(chamber, q)) return true;
  const s = String(q ?? "");
  return chamber === "house" ? /^On Agreeing to the Conference Report/i.test(s) : /^On the Conference Report/i.test(s);
}

// The first characters of a turn as printed, whitespace joined, cut at a word boundary.
export const EXCERPT_CHARS = 300;
export function excerpt(text, n = EXCERPT_CHARS) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:]+$/, "")}…`;
}

export const billKey = (congress, type, number) => `${congress}|${String(type).toLowerCase()}|${Number(number)}`;

// One member's turns and recorded votes -> one entry per bill, newest turn first:
// {key, congress, bill_type, number, title, turns (newest first), votes (passage-type, oldest first)}.
// A bill appears only when the member spoke on it; votes without a turn on that bill are left out
// (the member's full voting record is elsewhere on the page). No entry says anything about whether
// the member spoke or how their votes compare.
export function wordsAndVotes(turns, votes, bills = new Map()) {
  const byBill = new Map();
  const seen = new Set();
  for (const t of turns ?? []) {
    const id = `${t.granule_id}|${t.page ?? ""}|${t.seq ?? ""}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const k = billKey(t.congress, t.bill_type, t.number);
    if (!byBill.has(k)) {
      const b = bills.get(k);
      byBill.set(k, { key: k, congress: t.congress, bill_type: String(t.bill_type).toLowerCase(), number: Number(t.number),
        title: b ? billName(b) : null, turns: [], votes: [] });
    }
    byBill.get(k).turns.push(t);
  }
  for (const v of votes ?? []) {
    if (v.bill_type == null || !isPassageType(v.chamber, v.question)) continue;
    const e = byBill.get(billKey(v.bill_congress, v.bill_type, v.bill_number));
    if (e && !e.votes.some((x) => x.vote_id === v.vote_id)) e.votes.push(v);
  }
  const dayOf = (t) => String(t.record_date ?? "");
  for (const e of byBill.values()) {
    e.turns.sort((a, z) => dayOf(z).localeCompare(dayOf(a)) || String(a.page ?? "").localeCompare(String(z.page ?? ""), "en", { numeric: true }) || (a.seq ?? 0) - (z.seq ?? 0));
    e.votes.sort((a, z) => String(a.voted_at).localeCompare(String(z.voted_at)));
  }
  return [...byBill.values()].sort((a, z) => dayOf(z.turns[0]).localeCompare(dayOf(a.turns[0])) || a.key.localeCompare(z.key));
}

// A bill's roll calls (in the order given) with one member's recorded position on each: null when
// the member has no position on that roll call (not in that chamber, not serving then, or a vote
// delegates can't cast). `passage` marks passage-type votes.
export function stageRows(votes, positions = []) {
  const pos = new Map((positions ?? []).map((p) => [p.vote_id, p.position]));
  return (votes ?? []).map((v) => ({ ...v, passage: isPassageType(v.chamber, v.question), position: pos.has(v.vote_id) ? pos.get(v.vote_id) : null }));
}

// A bill with more than `over` roll calls opens on its passage-type votes (when it has any); the
// rest are one tap away. The same fixed rule for every bill.
export const COMPACT_OVER = 12;
export function compactRows(rows, showAll = false, over = COMPACT_OVER) {
  const passage = rows.filter((r) => r.passage);
  const can = rows.length > over && passage.length > 0;
  return { rows: can && !showAll ? passage : rows, can, compact: can && !showAll, passage: passage.length, total: rows.length };
}
