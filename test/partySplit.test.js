import { test } from "node:test";
import assert from "node:assert/strict";
import { partyCounts, seeDifferedText, differedPhrase, shareText } from "../src/lib/partySplit.js";

test("party counts use the Clerk's words for the member's vote and the compared party", () => {
  const r = { position: "Nay", compared_party: "Democrat", party_yes: 44, party_no: 3 };
  assert.equal(partyCounts(r), "Democrats: 44 Yea, 3 Nay");
  assert.equal(partyCounts({ ...r, position: "No", compared_party: "Republican" }), "Republicans: 44 Aye, 3 No");
  assert.equal(partyCounts(r, "es"), "Demócratas: 44 Yea, 3 Nay");
});

test("the at-a-glance link text matches the rounded figure it sits under", () => {
  assert.equal(seeDifferedText(95, 100), "See the other 5%: 5 votes that differed");
  assert.equal(seeDifferedText(99, 100), "See the other 1%: 1 vote that differed");
  assert.match(seeDifferedText(95, 100, "es"), /^Ver el 5% restante: 5 votaciones/);
  // 94.5% rounds to 95%, so the rest reads 5% (not 6%): the two always add to 100.
  assert.match(seeDifferedText(189, 200), /^See the other 5%/);
});

test("neutral wording for every party", () => {
  assert.equal(differedPhrase("Democrat"), "voted differently from most Democratic members");
  assert.equal(differedPhrase("Republican"), "voted differently from most Republican members");
  for (const w of [differedPhrase("Democrat"), seeDifferedText(5, 10), partyCounts({ position: "Yea", compared_party: "Republican", party_yes: 1, party_no: 2 })]) {
    assert.doesNotMatch(w, /broke|defied|maverick|rebel|defect/i);
  }
});

test("shares: no 100% or 0% beside a count that isn't all or none", () => {
  assert.equal(shareText(998, 1000), "99.8%");
  assert.equal(shareText(1000, 1000), "100%");
  assert.equal(shareText(2, 1000), "0.2%");
  assert.equal(shareText(0, 1000), "0%");
  assert.equal(shareText(95, 100), "95%");
  assert.equal(seeDifferedText(998, 1000), "See the other 0.2%: 2 votes that differed");
});
