import test from "node:test";
import assert from "node:assert/strict";
import { speakingTurns, turnIndexRow, isPassageQuestion, MIN_WORDS, blocks, turns } from "../scripts/ingest/floorRecord.mjs";
import { isPassageType, excerpt, wordsAndVotes, stageRows, compactRows, billKey, EXCERPT_CHARS } from "../lib/wordsVotes.js";
import { turnTallies, previousDays } from "../scripts/ingest/floor-debates.mjs";

const words = (n, w = "word") => Array.from({ length: n }, () => w).join(" ");
const T = (party, bioguide, n, extra = {}) => ({ label: `Mr. ${bioguide}`, speaker: { bioguide, party, state: "TX" }, officer: false, paras: [`Mr. Speaker, ${words(n)}.`], page: "H100", ...extra });
const g = { id: "CREC-2025-05-21-pt1-PgH100-2", startPage: "H100", title: "ONE BIG BILL" };
const item = (turn, o = {}) => ({ turn, seq: o.seq ?? 0, day: "2025-05-21", g, onMeasure: true, controller: false, ...o });
const vote = { vote_id: "house-119-1-145", chamber: "house" };
const bill = { congress: 119, bill_type: "hr", number: 1 };

test("speaking-turn index: every member's on-measure turns with 100+ substantive words, nothing else", () => {
  const items = [
    item(T("R", "R1", 150), { seq: 0 }),
    item(T("D", "D1", 150), { seq: 1 }),
    item({ ...T("R", "R1", 0), paras: [`Mr. Speaker, I yield myself such time as I may consume. I reserve the balance of my time. ${words(5)}.`] }, { seq: 2 }), // procedural
    item(T("D", "D2", MIN_WORDS - 1), { seq: 3 }),                       // one word short
    item({ label: "The SPEAKER pro tempore", speaker: null, officer: true, paras: [words(300)] }, { seq: 4 }),
    item({ label: "Mr. NOBODY", speaker: null, officer: false, paras: [words(300)] }, { seq: 5 }),   // not in the MODS
    item(T("I", "I1", 300), { seq: 6, onMeasure: false }),               // Senate section about something else
    item(T("D", "D1", 120), { seq: 7 }),                                 // a second turn by the same member is kept
    item(T("I", "I1", MIN_WORDS), { seq: 8 }),
  ];
  const got = speakingTurns(items).map((x) => x.seq);
  assert.deepEqual(got, [0, 1, 7, 8]);
});

test("speaking-turn index: the same rule for every party (swapping party letters changes nothing but the letters)", () => {
  const items = [item(T("R", "A", 150), { seq: 0 }), item(T("D", "B", 50), { seq: 1 }), item(T("D", "C", 200), { seq: 2 }), item(T("R", "E", 80), { seq: 3 })];
  const swap = items.map((x) => ({ ...x, turn: { ...x.turn, speaker: { ...x.turn.speaker, party: x.turn.speaker.party === "D" ? "R" : "D" } } }));
  assert.deepEqual(speakingTurns(items).map((x) => x.turn.speaker.bioguide), speakingTurns(swap).map((x) => x.turn.speaker.bioguide));
});

test("speaking-turn index rows: location, length and opening words as printed; turns read from the Record's text", () => {
  const text = [
    "  Mr. ARRINGTON. Mr. Speaker, I rise in support of H.R. 1. " + words(120, "budget") + ".",
    "[[Page H101]]",
    "  Mr. BOYLE of Pennsylvania. Mr. Speaker, I yield myself such time as I may consume.",
  ].join("\n");
  const speakers = [
    { printed: "Mr. ARRINGTON", bioguide: "A000375", party: "R", state: "TX" },
    { printed: "Mr. BOYLE of Pennsylvania", bioguide: "B001296", party: "D", state: "PA" },
  ];
  const ts = turns(blocks(text, "H100"), speakers);
  const items = ts.map((turn, seq) => item(turn, { seq }));
  const rows = speakingTurns(items).map((it) => turnIndexRow(vote, bill, it));
  assert.equal(rows.length, 1);                                            // Boyle's yielding turn is procedural
  const r = rows[0];
  assert.equal(r.bioguide_id, "A000375");
  assert.equal(r.party, "R");
  assert.equal(r.printed_name, "Mr. ARRINGTON");
  assert.equal(r.page, "H100");
  assert.equal(r.granule_id, g.id);
  assert.equal(r.seq, 0);
  assert.equal(r.vote_id, "house-119-1-145");
  assert.equal(r.source_url, `https://www.govinfo.gov/app/details/CREC-2025-05-21/${g.id}`);
  assert.match(r.excerpt, /^Mr\. Speaker, I rise in support of H\.R\. 1\. budget/);
  assert.ok(r.excerpt.length <= EXCERPT_CHARS + 1);
  assert.ok(r.word_count >= 120 && r.substantive_words >= MIN_WORDS);
  assert.ok(!("text" in r));                                               // an index, not the statement
});

test("excerpt: whole text when short; otherwise cut at a word with an ellipsis", () => {
  assert.equal(excerpt("  Mr. Speaker,\n  I rise.  "), "Mr. Speaker, I rise.");
  const e = excerpt(words(100, "abcdefg"));
  assert.ok(e.endsWith("abcdefg…"));
  assert.ok(e.length <= EXCERPT_CHARS + 1);
});

test("passage-type votes: the statement set is unchanged; conference reports are added for the index only", () => {
  assert.equal(isPassageQuestion("house", "On Agreeing to the Conference Report"), false);
  assert.equal(isPassageType("house", "On Agreeing to the Conference Report"), true);
  assert.equal(isPassageType("senate", "On the Conference Report"), true);
  for (const [c, q] of [["house", "On Passage"], ["house", "On Motion to Suspend the Rules and Pass, as Amended"], ["house", "On Motion to Concur in the Senate Amendment"],
    ["house", "Passage, Objections of the President Notwithstanding"], ["senate", "On Passage of the Bill"], ["senate", "On Overriding the Veto"]]) {
    assert.equal(isPassageType(c, q), true, q);
    assert.equal(isPassageQuestion(c, q), true, q);
  }
  for (const [c, q] of [["house", "On Motion to Recommit"], ["house", "On Agreeing to the Amendment"], ["senate", "On the Cloture Motion"], ["senate", "On the Motion to Proceed"]]) {
    assert.equal(isPassageType(c, q), false, q);
  }
});

test("each set bounds its windows by its own earlier votes", () => {
  const vs = [
    { vote_id: "a", chamber: "house", bill_congress: 119, bill_type: "hr", bill_number: 1, voted_at: "2025-05-22T12:00:00Z" },
    { vote_id: "b", chamber: "senate", bill_congress: 119, bill_type: "hr", bill_number: 1, voted_at: "2025-07-01T12:00:00Z" },
    { vote_id: "c", chamber: "house", bill_congress: 119, bill_type: "hr", bill_number: 1, voted_at: "2025-07-03T12:00:00Z" },
  ];
  const p = previousDays(vs);
  assert.equal(p.get("a"), undefined);
  assert.equal(p.get("b"), undefined);
  assert.equal(p.get("c"), "2025-05-22");
});

const turnRow = (o) => ({ granule_id: "G1", seq: 0, congress: 119, bill_type: "hr", number: 1, chamber: "house", record_date: "2025-05-21", page: "H100", word_count: 300, excerpt: "x", ...o });
const pv = (o) => ({ vote_id: "v", chamber: "house", voted_at: "2025-05-22T15:00:00Z", question: "On Passage", result: "Passed", position: "Yea", bill_congress: 119, bill_type: "hr", bill_number: 1, ...o });

test("words and votes: one entry per bill the member spoke on, newest first; passage-type votes only, each dated", () => {
  const ts = [
    turnRow({ granule_id: "G1", seq: 3, record_date: "2025-05-21" }),
    turnRow({ granule_id: "G1", seq: 9, record_date: "2025-05-21" }),
    turnRow({ granule_id: "G1", seq: 3, record_date: "2025-05-21" }),         // duplicate: stored once
    turnRow({ granule_id: "G2", seq: 0, number: 22, record_date: "2025-04-10" }),
    turnRow({ granule_id: "G3", seq: 1, number: 4, record_date: "2025-06-12" }),
  ];
  const votes = [
    pv({ vote_id: "v1", voted_at: "2025-05-22T15:00:00Z", position: "Yea" }),
    pv({ vote_id: "v2", voted_at: "2025-07-03T15:00:00Z", question: "On Motion to Concur in the Senate Amendment", position: "Nay" }),
    pv({ vote_id: "v3", question: "On Motion to Recommit", position: "Nay" }),              // not passage-type
    pv({ vote_id: "v4", bill_number: 99 }),                                                // a bill they didn't speak on
    pv({ vote_id: "v5", voted_at: "2025-12-01T15:00:00Z", question: "On Agreeing to the Conference Report", position: "Yea" }),
  ];
  const bills = new Map([[billKey(119, "hr", 1), { short_title: "One Big Bill Act", title: "An Act..." }]]);
  const out = wordsAndVotes(ts, votes, bills);
  assert.deepEqual(out.map((e) => e.number), [4, 1, 22]);
  const hr1 = out[1];
  assert.equal(hr1.title, "One Big Bill Act");
  assert.equal(hr1.turns.length, 2);
  // Different positions on the same bill appear as separate dated rows, oldest first, as recorded.
  assert.deepEqual(hr1.votes.map((v) => [v.vote_id, v.position]), [["v1", "Yea"], ["v2", "Nay"], ["v5", "Yea"]]);
  assert.equal(out[0].votes.length, 0);
  assert.ok(!out.some((e) => e.number === 99));
  // Nothing in an entry labels or compares: only records.
  assert.deepEqual(Object.keys(hr1).sort(), ["bill_type", "congress", "key", "number", "title", "turns", "votes"]);
});

test("words and votes: nothing for a member who didn't speak", () => {
  assert.deepEqual(wordsAndVotes([], [pv({})]), []);
});

test("bill votes: the member's position on each roll call in the order given, null where none is recorded", () => {
  const vs = [
    { vote_id: "house-119-1-190", chamber: "house", voted_at: "2025-07-03T18:00:00Z", question: "On Motion to Concur in the Senate Amendment", result: "Passed" },
    { vote_id: "senate-119-1-372", chamber: "senate", voted_at: "2025-07-01T16:00:00Z", question: "On Passage of the Bill", result: "Bill Passed" },
    { vote_id: "house-119-1-145", chamber: "house", voted_at: "2025-05-22T10:00:00Z", question: "On Passage", result: "Passed" },
    { vote_id: "house-119-1-144", chamber: "house", voted_at: "2025-05-22T09:00:00Z", question: "On Motion to Recommit", result: "Failed" },
  ];
  const rows = stageRows(vs, [{ vote_id: "house-119-1-145", position: "Yea" }, { vote_id: "house-119-1-190", position: "Nay" }, { vote_id: "house-119-1-144", position: "Not Voting" }]);
  assert.deepEqual(rows.map((r) => r.vote_id), vs.map((v) => v.vote_id));
  assert.deepEqual(rows.map((r) => r.position), ["Nay", null, "Yea", "Not Voting"]);
  assert.deepEqual(rows.map((r) => r.passage), [true, true, true, false]);
  assert.deepEqual(stageRows(vs).map((r) => r.position), [null, null, null, null]);
});

test("bill votes: over 12 roll calls opens on the passage-type votes; one tap shows all; never empty", () => {
  const mk = (n, q) => Array.from({ length: n }, (_, i) => ({ vote_id: `${q}-${i}`, chamber: "senate", question: q }));
  const many = stageRows([...mk(2, "On Passage of the Bill"), ...mk(11, "On the Amendment")]);
  const c = compactRows(many);
  assert.equal(c.rows.length, 2); assert.equal(c.compact, true); assert.equal(c.total, 13); assert.equal(c.passage, 2);
  assert.equal(compactRows(many, true).rows.length, 13);
  assert.equal(compactRows(stageRows(mk(12, "On the Amendment").concat(mk(0, "x")))).compact, false);   // 12 or fewer: all
  assert.equal(compactRows(stageRows(mk(20, "On the Amendment"))).rows.length, 20);                       // no passage votes: all
});

test("turn tallies: turns, members and bills, by chamber and party", () => {
  const t = turnTallies([
    { bioguide_id: "A", party: "R", chamber: "house", congress: 119, bill_type: "hr", number: 1 },
    { bioguide_id: "A", party: "R", chamber: "house", congress: 119, bill_type: "hr", number: 2 },
    { bioguide_id: "B", party: "D", chamber: "senate", congress: 119, bill_type: "hr", number: 1 },
  ], [{ status: "found" }, { status: "none" }]);
  assert.deepEqual(t, { votes: 2, votesFound: 1, turns: 3, members: 2, bills: 2, byChamber: { house: 2, senate: 1 }, byParty: { R: 2, D: 1 }, membersByParty: { R: 1, D: 1 } });
});

test("index: a turn ends at a misprinted 'Mr. NAME:' paragraph or the cloture-motion narration; the rest is credited to no one", () => {
  const yielding = item({ ...T("R", "A000375", 0), paras: ["Mr. Chair, I yield an additional 15 seconds to the gentleman from Georgia.", `Mr. CLYDE: Mr. Chair, ${words(300)}.`] });
  assert.equal(speakingTurns([yielding]).length, 0);                    // Clyde's words don't count for Arrington
  const cloture = item({ ...T("R", "T000250", 0), paras: ["Mr. President, I send a cloture motion to the desk.",
    "The cloture motion having been presented under rule XXII, the Chair directs the clerk to read the motion.",
    "The senior assistant bill clerk read as follows:", `We, the undersigned Senators, ${words(120)}.`] });
  assert.equal(speakingTurns([cloture]).length, 0);
  const real = item({ ...T("D", "B001296", 150), paras: [`Mr. Speaker, ${words(150)}.`, `Mr. Speaker, ${words(10)}.`] });
  assert.equal(speakingTurns([real])[0].turn.paras.length, 2);         // ordinary paragraphs stay
});

test("which Congresses a run reads: the current one, plus the previous for its first 45 days; --congress wins", async () => {
  const { congressesToRead, congressStart } = await import("../scripts/ingest/floor-debates.mjs");
  assert.equal(congressStart(120), "2027-01-03");
  assert.deepEqual(congressesToRead(new Date("2026-12-01T17:00:00Z")), [119]);
  assert.deepEqual(congressesToRead(new Date("2027-01-02T17:00:00Z")), [119]);          // Jan 2 is still the 119th
  assert.deepEqual(congressesToRead(new Date("2027-01-03T17:00:00Z")), [119, 120]);
  assert.deepEqual(congressesToRead(new Date("2027-02-16T17:00:00Z")), [119, 120]);
  assert.deepEqual(congressesToRead(new Date("2027-02-17T17:00:00Z")), [120]);
  assert.deepEqual(congressesToRead(new Date("2027-01-10T17:00:00Z"), "119"), [119]);
});

test("debate window: span or the day after an earlier vote, never before the bill's Congress began", async () => {
  const { windowStart } = await import("../scripts/ingest/floor-debates.mjs");
  assert.equal(windowStart("2025-07-01", 30, null, 119), "2025-06-01");
  assert.equal(windowStart("2025-07-01", 30, "2025-06-20", 119), "2025-06-21");
  assert.equal(windowStart("2027-01-10", 30, null, 120), "2027-01-03");                // not into the 119th's Record
  assert.equal(windowStart("2027-01-10", 14, null, 120), "2027-01-03");
  assert.equal(windowStart("2027-01-02", 30, null, 119), "2026-12-03");                // the 119th's last days read as before
});
