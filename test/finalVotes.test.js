import { test } from "node:test";
import assert from "node:assert/strict";
import { isFinalPassage, latestFinalVotes, FINAL_QUESTION_PATTERNS, finalQuestionFilter, congressStart } from "../src/lib/finalVotes.js";

const v = (id, question, voted_at, extra = {}) => ({ vote_id: id, chamber: "house", question, voted_at, result: "Passed", ...extra });

// Clerk wordings, one per rule in voteKind.js.
const FINAL = [
  "On Passage", "On Passage of the Bill", "Passage", "On the Joint Resolution", "On the Concurrent Resolution", "On the Resolution",
  "On Motion to Concur in the Senate Amendment", "On the Motion (Motion to Concur in the House Amendment to the Senate Amendment)",
  "On Motion to Suspend the Rules and Pass, as Amended", "On Agreeing to the Resolution",
  "On the Passage of the Bill, the Objections of the President to the Contrary Notwithstanding",
];
const NOT_FINAL = [
  "On the Nomination", "On the Cloture Motion", "On Cloture on the Motion to Proceed", "On the Amendment", "On Agreeing to the Amendment",
  "On Ordering the Previous Question", "On Motion to Recommit", "On the Motion to Table", "On the Motion to Proceed",
  "On Motion to Waive", "On Motion to Discharge", "Election of the Speaker", "Call of the House", "On Approving the Journal",
];

test("final-vote classification follows the clerk's question wording", () => {
  for (const q of FINAL) assert.equal(isFinalPassage(v("x", q, "2026-01-01")), true, q);
  for (const q of NOT_FINAL) assert.equal(isFinalPassage(v("x", q, "2026-01-01")), false, q);
});

test("a House rule for debate adopted by resolution is not a final vote", () => {
  const rule = v("r", "On Agreeing to the Resolution", "2026-01-01", { description: "Providing for consideration of the bill (H.R. 1) to do a thing" });
  assert.equal(isFinalPassage(rule), false);
  assert.equal(isFinalPassage({ ...rule, description: "Expressing the sense of the House" }), true);
});

test("the database pre-filter patterns never miss a question the rule accepts", () => {
  const re = (p) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "i");
  const res = FINAL_QUESTION_PATTERNS.map(re);
  for (const q of FINAL) assert.ok(res.some((r) => r.test(q)), `pre-filter misses: ${q}`);
  assert.match(finalQuestionFilter(), /^question\.ilike\."On Passage\*",/);
});

test("latestFinalVotes: five newest final votes, newest first, ignoring everything else", () => {
  const rows = [
    v("1", "On Passage", "2026-03-01"), v("2", "On the Nomination", "2026-03-02"), v("3", "On Passage", "2026-03-03"),
    v("4", "On Motion to Suspend the Rules and Pass", "2026-03-04"), v("5", "On the Amendment", "2026-03-05"),
    v("6", "On Passage", "2026-03-06"), v("7", "On the Resolution", "2026-03-07"), v("8", "On Passage", "2026-03-08"),
  ];
  assert.deepEqual(latestFinalVotes(rows).map((x) => x.vote_id), ["8", "7", "6", "4", "3"]);
  assert.deepEqual(latestFinalVotes(rows, { n: 2 }).map((x) => x.vote_id), ["8", "7"]);
});

test("latestFinalVotes: only votes in the Congress asked for, and none is an empty list", () => {
  const rows = [v("old", "On Passage", "2024-12-20"), v("new", "On Passage", "2025-01-10")];
  assert.deepEqual(latestFinalVotes(rows, { since: congressStart(119) }).map((x) => x.vote_id), ["new"]);
  assert.deepEqual(latestFinalVotes(rows, { since: congressStart(120) }), []);
  assert.deepEqual(latestFinalVotes([], {}), []);
  assert.equal(congressStart(119), "2025-01-03");
  assert.equal(congressStart(120), "2027-01-03");
});
