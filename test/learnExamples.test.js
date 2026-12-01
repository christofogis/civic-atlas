import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { latestLaw, stalledAfterOneChamber, voteCategory, latestVotesByCategory, latestHousePassageWithoutRollCall,
  mostLobbied, latestCommitteeMeeting, chamberLeaders, buildLearnExamples, VOTE_CATEGORIES } from "../lib/learnExamples.js";

const bill = (o) => ({ congress: 119, bill_type: "hr", number: 1, title: "T", short_title: null, ...o });

test("latest law: newest enactment date, then the highest public law number", () => {
  const rows = [
    bill({ number: 10, became_law_date: "2026-11-23", law_number: "Public Law 119-147" }),
    bill({ number: 5, became_law_date: "2026-11-23", law_number: "Public Law 119-149" }),
    bill({ number: 3, became_law_date: "2026-10-01", law_number: "Public Law 119-150" }),
    bill({ number: 2 }),
  ];
  assert.equal(latestLaw(rows).number, 5);
  assert.equal(latestLaw([]), null);
});

test("stalled after one chamber: 90 days on, nothing after the other chamber received it", () => {
  const today = "2026-12-01";
  const rows = [
    // Passed the House Sep 2, referred in the Senate Sep 14: counts.
    bill({ number: 1, passed_house_date: "2026-09-02", latest_action_date: "2026-09-14" }),
    // Too recent (under 90 days).
    bill({ number: 2, passed_house_date: "2026-10-01", latest_action_date: "2026-10-02" }),
    // Action a month after passing: the other chamber did something.
    bill({ number: 3, passed_house_date: "2026-08-20", latest_action_date: "2026-10-20" }),
    // Passed both chambers.
    bill({ number: 4, passed_house_date: "2026-08-01", passed_senate_date: "2026-08-05", latest_action_date: "2026-08-05" }),
    // A simple resolution needs one chamber only: not a stalled bill.
    bill({ bill_type: "hres", number: 5, passed_house_date: "2026-08-30", latest_action_date: "2026-08-30" }),
    // Senate bill, older.
    bill({ bill_type: "s", number: 6, passed_senate_date: "2026-06-01", latest_action_date: "2026-06-03" }),
  ];
  const s = stalledAfterOneChamber(rows, today);
  assert.equal(s.number, 1);
  assert.equal(s.passed_chamber, "house");
  assert.equal(s.passed_date, "2026-09-02");
  assert.equal(stalledAfterOneChamber(rows.slice(1), today).bill_type, "s");
  assert.equal(stalledAfterOneChamber([], today), null);
});

const v = (o) => ({ vote_id: "x", chamber: "house", voted_at: "2026-01-01T00:00:00Z", question: "On Passage", description: "", required: null, bill_type: "hr", bill_congress: 119, bill_number: 1, ...o });

test("vote categories follow the clerk's question, as the vote tables label it", () => {
  assert.equal(voteCategory(v({ question: "On Passage" })), "majority_passage");
  assert.equal(voteCategory(v({ question: "On Motion to Suspend the Rules and Pass" })), "suspension");
  assert.equal(voteCategory(v({ question: "Passage, Objections of the President To The Contrary Notwithstanding" })), "veto_override");
  assert.equal(voteCategory(v({ chamber: "senate", question: "On the Cloture Motion H.R. 2347", required: "3/5" })), "cloture");
  // Cloture on a nomination needs a simple majority: not the 60-vote example.
  assert.equal(voteCategory(v({ chamber: "senate", question: "On the Cloture Motion PN1272-10", required: "1/2", bill_type: null })), null);
  assert.equal(voteCategory(v({ chamber: "senate", question: "On the Nomination PN1272-13", required: "1/2", bill_type: null })), "confirmation");
  assert.equal(voteCategory(v({ chamber: "senate", question: "On Passage of the Bill H.R. 2347", required: "1/2" })), "majority_passage");
  // A House rule for debate is procedural, and a concurrent resolution doesn't become law.
  assert.equal(voteCategory(v({ question: "On Agreeing to the Resolution", description: "Providing for consideration of H.R. 5", bill_type: "hres" })), null);
  assert.equal(voteCategory(v({ chamber: "senate", question: "On the Concurrent Resolution H.Con.Res. 93", required: "1/2", bill_type: "hconres" })), null);
  assert.equal(voteCategory(v({ question: "On Agreeing to the Amendment" })), null);
});

test("latest vote of each kind: newest time, every category present (null when none)", () => {
  const out = latestVotesByCategory([
    v({ vote_id: "a", voted_at: "2026-03-01T00:00:00Z" }),
    v({ vote_id: "b", voted_at: "2026-04-01T00:00:00Z" }),
    v({ vote_id: "c", voted_at: "2026-02-01T00:00:00Z", question: "On Motion to Suspend the Rules and Pass" }),
  ]);
  assert.deepEqual(Object.keys(out), VOTE_CATEGORIES);
  assert.equal(out.majority_passage.vote_id, "b");
  assert.equal(out.suspension.vote_id, "c");
  assert.equal(out.cloture, null);
});

test("House passage without a roll call: skips bills with a recorded House passage vote", () => {
  const bills = [
    bill({ number: 1, passed_house_date: "2026-11-20" }),
    bill({ number: 2, passed_house_date: "2026-11-18" }),
    bill({ bill_type: "hres", number: 3, passed_house_date: "2026-11-21" }),
  ];
  const votes = [v({ bill_number: 1, question: "On Motion to Suspend the Rules and Pass" })];
  assert.equal(latestHousePassageWithoutRollCall(bills, votes).number, 2);
  // An amendment roll call on the bill is not a passage vote.
  assert.equal(latestHousePassageWithoutRollCall(bills, [v({ bill_number: 1, question: "On Agreeing to the Amendment" })]).number, 1);
});

test("most lobbied: highest count in the Congress, ties to the lower number", () => {
  const rows = [{ congress: 119, bill_type: "hr", number: 9, clients: 50 }, { congress: 119, bill_type: "hr", number: 4, clients: 50 },
    { congress: 118, bill_type: "hr", number: 1, clients: 999 }];
  assert.equal(mostLobbied(rows, 119).number, 4);
  assert.equal(mostLobbied(rows, 120), null);
});

test("latest committee meeting: already held, not canceled", () => {
  const rows = [
    { event_id: "1", meeting_at: "2026-11-30T15:00:00Z", status: "Scheduled" },
    { event_id: "2", meeting_at: "2026-12-01T15:00:00Z", status: "Canceled" },
    { event_id: "3", meeting_at: "2026-12-05T15:00:00Z", status: "Scheduled" },
  ];
  assert.equal(latestCommitteeMeeting(rows, "2026-12-01T20:00:00Z").event_id, "1");
});

test("leaders: the five core posts per chamber, House first, same order for both sides", () => {
  const roles = [
    { bioguide_id: "A", chamber: "senate", title: "Senate Minority Whip", start_date: "2025-01-03", end_date: null },
    { bioguide_id: "B", chamber: "house", title: "Speaker of the House", start_date: "2025-01-03", end_date: null },
    { bioguide_id: "C", chamber: "house", title: "Assistant House Minority Leader", start_date: "2025-01-03", end_date: null },
    { bioguide_id: "D", chamber: "house", title: "House Majority Leader", start_date: "2023-01-03", end_date: "2025-01-03" },
  ];
  const out = chamberLeaders(roles, [{ bioguide_id: "B", name: "Bee", party: "Independent" }], "2026-12-01");
  assert.deepEqual(out.map((r) => r.title), ["Speaker of the House", "Senate Minority Whip"]);
  assert.equal(out[0].name, "Bee");
});

test("lobbying falls back to the previous Congress in a new Congress's first weeks", () => {
  const file = buildLearnExamples({ today: "2027-01-10", now: "2027-01-10T00:00:00Z", congress: 120, laws: [], onceBills: [], housePassed: [], votes: [],
    lobbying: [{ congress: 119, bill_type: "hr", number: 1, clients: 3 }], meetings: [], roles: [], people: [], lobbyBills: [] });
  assert.equal(file.lobbying.congress, 119);
});

test("the committed file has the shape the Learn pages read", () => {
  const f = JSON.parse(readFileSync(new URL("../public/data/learn-examples.json", import.meta.url), "utf8"));
  for (const k of ["law", "stalled", "voice", "votes", "lobbying", "meeting", "leaders"]) assert.ok(k in f, k);
  assert.deepEqual(Object.keys(f.votes), VOTE_CATEGORIES);
});
