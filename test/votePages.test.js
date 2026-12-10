import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVoteId, parseVoteParams, voteIdOf, votePath, votesPath, memberBillPath, parseMemberBillParams } from "../src/lib/votePaths.js";
import { parseMemberBillQuery, buildLedger, billQueryText, memberBillPairs } from "../src/lib/memberBill.js";
import { readFilters, searchArgs, filterParams, voteListColumns, memberPositionColumns, PAGE } from "../src/lib/voteSearch.js";
import { citeText, asOfText, latestIngest } from "../src/lib/cite.js";
import { toCsv } from "../src/lib/csv.js";

test("a vote's page address is its four-part id, and parses back", () => {
  assert.deepEqual(parseVoteId("house-119-1-17"), { chamber: "house", congress: 119, session: 1, roll: 17 });
  assert.equal(parseVoteId("senate-118-2-270").roll, 270);
  assert.equal(parseVoteId("nope-119-1-17"), null);
  assert.equal(parseVoteId("house-119-4-17"), null);
  assert.equal(votePath({ vote_id: "house-119-1-17" }), "/vote/house/119/1/17");
  assert.equal(votePath({ chamber: "senate", congress: 119, session: 2, roll_number: 270 }), "/vote/senate/119/2/270");
  assert.equal(votePath({}), "/votes");
  assert.equal(voteIdOf(parseVoteParams({ chamber: "house", congress: "119", session: "1", roll: "17" })), "house-119-1-17");
  assert.equal(parseVoteParams({ chamber: "House", congress: "119", session: "1", roll: "17" }).chamber, "house");
  for (const bad of [{ chamber: "joint", congress: "119", session: "1", roll: "1" }, { chamber: "house", congress: "x", session: "1", roll: "1" },
    { chamber: "house", congress: "119", session: "4", roll: "1" }, { chamber: "house", congress: "119", session: "1", roll: "0" }, {}]) assert.equal(parseVoteParams(bad), null);
});

test("votes search and member-on-bill paths", () => {
  assert.equal(votesPath({ chamber: "senate", q: "cloture", congress: "" }), "/votes?chamber=senate&q=cloture");
  assert.equal(votesPath(), "/votes");
  assert.equal(memberBillPath("S001150", { congress: 119, bill_type: "sjres", number: 221 }), "/member/S001150/bill/119/sjres/221");
  assert.equal(memberBillPath("S001150", { bill_congress: 119, bill_type: "s", bill_number: 5 }), "/member/S001150/bill/119/s/5");
  assert.deepEqual(parseMemberBillParams({ bioguide: "S001150", congress: "119", type: "SJRES", number: "221" }), { bioguide: "S001150", congress: 119, bill_type: "sjres", number: 221 });
  assert.equal(parseMemberBillParams({ bioguide: "s1", congress: "119", type: "hr", number: "1" }), null);
  assert.equal(parseMemberBillParams({ bioguide: "S001150", congress: "119", type: "xx", number: "1" }), null);
});

test("search reads a member and a bill out of one query", () => {
  assert.deepEqual(parseMemberBillQuery("Schiff S.J.Res. 221"), { name: "Schiff", ref: { bill_type: "sjres", number: 221 } });
  assert.deepEqual(parseMemberBillQuery("S.J.Res. 221 Schiff"), { name: "Schiff", ref: { bill_type: "sjres", number: 221 } });
  assert.deepEqual(parseMemberBillQuery("Ro Khanna H.R. 1"), { name: "Ro Khanna", ref: { bill_type: "hr", number: 1 } });
  assert.deepEqual(parseMemberBillQuery("Booker's S. 5"), { name: "Booker", ref: { bill_type: "s", number: 5 } });
  assert.deepEqual(parseMemberBillQuery("schiff on hr1"), { name: "schiff", ref: { bill_type: "hr", number: 1 } });
  // Not a member plus a bill: no type ("Schiff 221"), only a bill, only a name, one letter of name.
  for (const q of ["Schiff 221", "H.R. 1", "S.J.Res. 221", "Sanders", "", "x H.R. 1"]) assert.equal(parseMemberBillQuery(q), null, q);
});

test("filters from the address bar drop invalid values and become search arguments", () => {
  const f = readFilters(new URLSearchParams("chamber=senate&congress=119&from=2026-12-05&to=2026-12-01&outcome=passed&q=%20cloture%20%20H.R.%201 "));
  assert.deepEqual(f, { chamber: "senate", congress: "119", from: "2026-12-01", to: "2026-12-05", outcome: "passed", area: "", q: "cloture H.R. 1" });
  const bad = readFilters(new URLSearchParams("chamber=joint&congress=abc&from=12/1/2026&outcome=maybe"));
  assert.deepEqual(bad, { chamber: "", congress: "", from: "", to: "", outcome: "", area: "", q: "" });
  assert.deepEqual(searchArgs(f, 2), { p_chamber: "senate", p_congress: 119, p_from: "2026-12-01", p_to: "2026-12-05", p_outcome: "passed", p_area: null, p_q: "cloture H.R. 1", p_limit: PAGE, p_offset: 2 * PAGE });
  assert.deepEqual(filterParams(f), { chamber: "senate", congress: "119", from: "2026-12-01", to: "2026-12-05", outcome: "passed", q: "cloture H.R. 1" });
});

test("CSV rows: one per roll call and one per member", () => {
  const v = { vote_id: "senate-119-2-270", chamber: "senate", congress: 119, session: 2, roll_number: 270, voted_at: "2026-12-03T19:14:00Z", question: "On the Joint Resolution", description: 'S.J.Res. 221, "title"',
    result: "Joint Resolution Rejected", required: "1/2", yea_total: 47, nay_total: 51, present_total: 0, not_voting_total: 2, bill_type: "sjres", bill_number: 221, bill_title: "A joint resolution", policy_area: "Armed Forces and National Security", source_url: "https://www.senate.gov/x.xml" };
  const csv = toCsv([v], voteListColumns("https://example.org"));
  const [head, row] = csv.replace(/^﻿/, "").split("\r\n");
  assert.ok(head.startsWith("Date (Washington time),Chamber,Congress"));
  assert.ok(row.startsWith("2026-12-03,senate,119,2,270,On the Joint Resolution,"));
  assert.ok(row.includes('"S.J.Res. 221, ""title"""'));
  assert.ok(row.includes("SJRES 221"));
  assert.ok(row.includes("https://example.org/vote/senate/119/2/270"));
  const m = toCsv([{ bioguide_id: "S001150", name: "Adam B. Schiff", party_at_vote: "Democrat", state_at_vote: "CA", position: "Yea" }], memberPositionColumns(v)).split("\r\n")[1];
  assert.equal(m, '2026-12-03,senate,119,2,270,On the Joint Resolution,S001150,Adam B. Schiff,Democrat,CA,Yea,https://www.senate.gov/x.xml');
});

test("the ledger lists the record in date order, the same way for every member", () => {
  const bill = { introduced_date: "2026-03-01", sponsor_bioguide_id: "A1", reported_date: "2026-05-10" };
  const referrals = [{ committee_id: "SSFR", name: "Foreign Relations", first_activity_date: "2026-03-01", activities: ["Referred to"] }];
  const votes = [
    { vote_id: "senate-119-2-12", voted_at: "2026-06-02T18:00:00Z" },
    { vote_id: "senate-119-2-11", voted_at: "2026-06-01T18:00:00Z" },
    { vote_id: "house-119-2-40", voted_at: "2026-06-03T18:00:00Z" },
  ];
  const turns = [{ granule_id: "G1", seq: 1, record_date: "2026-06-02", chamber: "senate", page: "S100", word_count: 400 }, { granule_id: "G1", seq: 1, record_date: "2026-06-02", chamber: "senate", page: "S100", word_count: 400 }];
  const cosponsor = { sponsored_date: "2026-03-02", withdrawn_date: "2026-04-01", is_original: false };
  const sponsorLedger = buildLedger({ memberId: "A1", bill, referrals, turns, votes, positions: new Map([["senate-119-2-11", "Yea"], ["senate-119-2-12", "Nay"]]) });
  assert.deepEqual(sponsorLedger.entries.map((e) => e.kind), ["introduced", "referred", "sponsor", "reported", "vote", "remarks", "vote"]);
  assert.equal(sponsorLedger.noPosition, 1);
  const other = buildLedger({ memberId: "B2", bill, cosponsor, referrals, votes, positions: new Map() });
  assert.deepEqual(other.entries.map((e) => e.kind), ["introduced", "referred", "cosponsored", "withdrawn", "reported"]);
  assert.equal(other.noPosition, 3);
  // A cosponsorship with no date goes last, flagged as undated.
  const undated = buildLedger({ memberId: "B2", bill, cosponsor: { sponsored_date: null, withdrawn_date: null, is_original: true } });
  assert.equal(undated.entries.at(-1).kind, "cosponsored");
  assert.equal(undated.undated, 1);
  assert.equal(new Set(sponsorLedger.entries.map((e) => e.id)).size, sponsorLedger.entries.length);
});

test("citation line: title, site, URL, and when the data was last refreshed", () => {
  assert.equal(citeText({ title: "House roll call 270. ", url: "https://x.org/vote/house/119/1/270", asOf: "2026-12-09T12:47:00Z", lang: "en" }),
    "House roll call 270. Civic Atlas, https://x.org/vote/house/119/1/270, data as of Dec 9, 2026, 7:47 a.m. ET.");
  assert.equal(citeText({ title: "Votación 270", url: "https://x.org/a", asOf: "2026-12-09T22:47:00Z", lang: "es" }), "Votación 270. Civic Atlas, https://x.org/a, datos al 9 dic 2026, 17:47 ET.");
  assert.equal(citeText({ title: "T", url: "https://x.org/a", asOf: null, lang: "en" }), "T. Civic Atlas, https://x.org/a.");
  assert.equal(asOfText("garbage"), null);
  const fresh = [{ job: "votes-118", last_success_at: "2026-01-01T00:00:00Z" }, { job: "votes-119", last_success_at: "2026-12-09T12:00:00Z" }, { job: "bills", last_success_at: "2026-12-08T00:00:00Z" }];
  assert.equal(latestIngest(fresh, /^votes-\d+$/), "2026-12-09T12:00:00Z");
  assert.equal(latestIngest(fresh, "bills"), "2026-12-08T00:00:00Z");
  assert.equal(latestIngest(fresh, "nothing"), null);
});

test("a name plus a bill number offers each (member, bill) pair, newest Congress first", () => {
  assert.equal(billQueryText({ bill_type: "sjres", number: 221 }), "SJRES 221");
  assert.equal(billQueryText({ bill_type: "s", number: 5 }), "S 5");
  const members = [{ bioguide_id: "A" }, { bioguide_id: "B" }, { bioguide_id: "C" }, { bioguide_id: "D" }];
  const bills = [{ congress: 119 }, { congress: 118 }];
  const pairs = memberBillPairs(members, bills);
  assert.deepEqual(pairs.map((x) => `${x.m.bioguide_id}${x.b.congress}`), ["A119", "A118", "B119", "B118", "C119", "C118"]);
  assert.equal(memberBillPairs(members, bills, { max: 3 }).length, 3);
  assert.deepEqual(memberBillPairs([], bills), []);
  assert.deepEqual(memberBillPairs(members, null), []);
});
