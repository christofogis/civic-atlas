import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseHouse, parseSenate } from "../scripts/ingest/votes.mjs";
import { amendmentParts } from "../src/lib/amendments.js";

const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), "utf8");

test("House roll call: the clerk's amendment-author text, no purpose", () => {
  const { vote } = parseHouse(fx("house-roll263.xml"), "https://clerk.house.gov/evs/2026/roll263.xml");
  assert.equal(vote.amendment_ref, "10");
  assert.equal(vote.amendment_author, "Crane of Arizona Part A Amendment No. 14");
  assert.equal(vote.amendment_purpose, null);
  assert.equal(vote.amendment_to, null);
});

test("Senate roll call: the clerk's statement of purpose and the amendment it is offered to, no author", () => {
  const { vote } = parseSenate(fx("senate-vote_119_2_00155.xml"), "u");
  assert.equal(vote.amendment_ref, "S.Amdt. 5763");
  assert.equal(vote.amendment_purpose, "To rescind unobligated balances under the One Big Beautiful Bill Act.");
  assert.equal(vote.amendment_to, "S.Amdt. 5453");
  assert.equal(vote.amendment_author, null);
  // An amendment offered straight to a bill has nothing after "to".
  const { vote: v2 } = parseSenate(fx("senate-vote_119_2_00267.xml"), "u");
  assert.equal(v2.amendment_purpose, "In the nature of a substitute.");
  assert.equal(v2.amendment_to, null);
  assert.equal(v2.bill_type, "hr");
});

test("a vote that is not about an amendment carries no amendment details", () => {
  const xml = `<rollcall-vote><vote-metadata><congress>119</congress><session>1st</session><rollcall-num>1</rollcall-num><legis-num>H R 1</legis-num>
    <vote-question>On Passage</vote-question><vote-result>Passed</vote-result><action-date>3-Jan-2025</action-date><action-time time-etz="12:00">12:00 PM</action-time></vote-metadata><vote-data/></rollcall-vote>`;
  const { vote } = parseHouse(xml, "u");
  assert.deepEqual([vote.amendment_author, vote.amendment_purpose, vote.amendment_to], [null, null, null]);
});

test("both chambers show their printed text the same way, as printed, in one order", () => {
  assert.deepEqual(amendmentParts({ amendment_author: "Crane of Arizona Part A Amendment No. 14", amendment_purpose: null, amendment_to: null }), ["Crane of Arizona Part A Amendment No. 14"]);
  assert.deepEqual(amendmentParts({ amendment_author: null, amendment_purpose: "To rescind unobligated balances.", amendment_to: "S.Amdt. 5453" }), ["To rescind unobligated balances.", "to S.Amdt. 5453"]);
  assert.equal(amendmentParts({ amendment_author: null, amendment_purpose: null, amendment_to: null }), null);
  assert.equal(amendmentParts(null), null);
});
