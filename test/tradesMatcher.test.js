import { test } from "node:test";
import assert from "node:assert/strict";
import { memberMatcher } from "../scripts/ingest/trades.mjs";

const members = [
  { bioguide_id: "H1", first_name: "Hana", last_name: "House" },
  { bioguide_id: "S1", first_name: "Sam", last_name: "Senate" },
];
const terms = [
  { bioguide_id: "H1", chamber: "house", state: "CA", district: 3, start_date: "2023-01-03", end_date: "2025-01-03" },
  { bioguide_id: "S1", chamber: "senate", state: "CA", district: null, start_date: "2019-01-03", end_date: "2025-01-03" },
];
const m = memberMatcher(members, terms);

test("a former House member and a former senator match by the same rule: up to a year after the term ends", () => {
  assert.equal(m.house("House", "CA03", "2025-06-01"), "H1");
  assert.equal(m.senate("Sam", "Senate", "2025-06-01"), "S1");
  assert.equal(m.house("House", "CA03", "2026-02-01"), null);
  assert.equal(m.senate("Sam", "Senate", "2026-02-01"), null);
});
