import test from "node:test";
import assert from "node:assert/strict";
import { officialName } from "../scripts/ingest/members.mjs";

test("officialName keeps the source's full name when it matches the member", () => {
  assert.equal(officialName({ first: "Kevin", last: "Hern", official_full: "Kevin Hern" }), "Kevin Hern");
  assert.equal(officialName({ first: "Nydia", last: "Velázquez", official_full: "Nydia M. Velazquez" }), "Nydia M. Velazquez");
});

test("officialName falls back to first + last when the full name is someone else's", () => {
  // T000493 on Dec 1, 2026: official_full "Kevin Hern", name Mark Tedford.
  assert.equal(officialName({ first: "Mark", last: "Tedford", official_full: "Kevin Hern" }), "Mark Tedford");
  assert.equal(officialName({ first: "A", last: "B", suffix: "Jr." }), null);
});
