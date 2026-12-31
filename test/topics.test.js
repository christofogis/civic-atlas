import { test } from "node:test";
import assert from "node:assert/strict";
import { POLICY_AREAS } from "../src/lib/policyAreas.js";
import { ISSUES } from "../src/lib/issues.js";
import { TOPIC_NAMES, topicName, topicInSentence, matchesTopic, sortTopics } from "../src/lib/topicNames.js";
import { sortLaws, latestLaw, splitPassed, overtaken } from "../src/lib/topicBills.js";

test("every policy area has one everyday name in each language, and no two share one", () => {
  for (const a of POLICY_AREAS) assert.ok(TOPIC_NAMES.get(a)?.every(Boolean), a);
  for (const i of [0, 1]) assert.equal(new Set([...TOPIC_NAMES.values()].map((n) => n[i])).size, POLICY_AREAS.length);
});

test("a one-area issue and its topic have the same name", () => {
  for (const i of ISSUES.filter((x) => x.areas.length === 1)) assert.equal(topicName(i.areas[0], "en"), i.en);
});

test("names inside a sentence keep proper nouns", () => {
  assert.equal(topicInSentence("Health", "en"), "health care");
  assert.equal(topicInSentence("Social Welfare", "en"), "Social Security and public assistance");
  assert.equal(topicInSentence("Native Americans", "en"), "Native Americans");
  assert.equal(topicInSentence("Social Welfare", "es"), "Seguro Social y asistencia pública");
});

test("find a topic: everyday or official words, either language, accents ignored", () => {
  assert.ok(matchesTopic("Crime and Law Enforcement", "guns"));
  assert.ok(matchesTopic("Immigration", "inmigracion"));
  assert.ok(matchesTopic("Finance and Financial Sector", "financial"));
  assert.ok(!matchesTopic("Health", "guns"));
  assert.ok(matchesTopic("Health", "  "));
});

test("order: alphabetical by the name shown; most laws first breaks ties alphabetically", () => {
  const rows = [{ policy_area: "Health", laws: 2 }, { policy_area: "Commerce", laws: 2 }, { policy_area: "Taxation", laws: 9 }];
  assert.deepEqual(sortTopics(rows, "az", "en").map((r) => r.policy_area), ["Commerce", "Health", "Taxation"]);
  assert.deepEqual(sortTopics(rows, "laws", "en").map((r) => r.policy_area), ["Taxation", "Commerce", "Health"]);
});

const law = (name, became_law_date) => ({ bill_type: "hr", number: 1, name, became_law_date });
test("laws: newest first, same day alphabetical, naming laws last; the tile's law counts its day", () => {
  const laws = [law("B Act", "2026-12-30"), law("To designate the X Post Office", "2026-12-31"), law("The A Act", "2026-12-30"), law("C Act", "2026-01-01")];
  assert.deepEqual(sortLaws(laws).map((b) => b.name), ["The A Act", "B Act", "C Act", "To designate the X Post Office"]);
  const l = latestLaw(laws);
  assert.equal(l.law.name, "The A Act");
  assert.equal(l.sameDay, 1);
  assert.equal(latestLaw([]), null);
  assert.equal(latestLaw([laws[1]]).law, laws[1]);
});

test("passed, not law: both chambers, one chamber, and resolutions apart", () => {
  const b = (bill_type, number, h, s) => ({ bill_type, number, name: `N${number}`, passed_house_date: h, passed_senate_date: s });
  const r = splitPassed([b("hr", 1, "2026-01-01", null), b("s", 2, null, "2026-02-01"), b("hr", 3, "2026-01-01", "2026-03-01"), b("sres", 4, null, "2026-01-01"), b("hconres", 5, "2026-01-01", "2026-01-02")]);
  assert.deepEqual(r.one.map((x) => x.number), [2, 1]);
  assert.deepEqual(r.both.map((x) => x.number), [3]);
  assert.deepEqual(r.resolutions.map((x) => x.number), [5, 4]);
});

test("a vote is overtaken when the other chamber later agrees with changes (H.R. 6644)", () => {
  const v = (vote_id, chamber, voted_at, question, result) => ({ vote_id, chamber, voted_at, question, result, description: "" });
  const votes = [
    v("h1", "house", "2026-05-20", "Agree to the Senate amendment with amendment", "Passed"),
    v("s1", "senate", "2026-06-22", "On the Motion (Motion to Concur in the House Amendment with an Amendment (SA 5823))", "Motion Agreed to (85-5)"),
    v("h2", "house", "2026-06-23", "On Motion to Suspend the Rules and Concur in Senate Adt", "Passed"),
  ];
  assert.deepEqual([...overtaken(votes, () => "x")], ["h1"]);
  assert.equal(overtaken([votes[0], { ...votes[1], result: "Motion Rejected (40-55)" }], () => "x").size, 0);
  assert.equal(overtaken(votes, (y) => y.vote_id).size, 0);
});
