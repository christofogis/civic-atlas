import test from "node:test";
import assert from "node:assert/strict";
import { congressAt, congressBand, lawsByArea } from "../lib/congressBand.js";
import { leadEntry } from "../src/lib/timelineOrder.js";

const at = (iso) => { const b = congressBand(new Date(iso)); return `${b.state} ${b.congress}`; };
test("congressBand: ending until noon ET on Jan 3, then what it did, then the new Congress", () => {
  assert.equal(at("2026-12-31T15:00:00Z"), "ending 119");
  assert.equal(congressBand(new Date("2026-12-31T15:00:00Z")).daysLeft, 3);
  assert.equal(at("2027-01-03T06:00:00Z"), "ending 119");
  assert.equal(congressBand(new Date("2027-01-03T06:00:00Z")).daysLeft, 0);
  assert.equal(at("2027-01-03T16:59:59Z"), "ending 119");
  assert.equal(at("2027-01-03T17:00:00Z"), "did 119");
  assert.equal(at("2027-03-01T12:00:00Z"), "did 119");
  assert.equal(at("2027-03-05T12:00:00Z"), "sofar 120");
  assert.equal(at("2028-01-03T12:00:00Z"), "sofar 120");
});
test("congressBand: the next transition works the same way", () => {
  assert.equal(at("2028-12-01T12:00:00Z"), "sofar 120");
  assert.equal(at("2028-12-20T12:00:00Z"), "ending 120");
  assert.equal(at("2029-01-03T18:00:00Z"), "did 120");
  assert.equal(at("2029-04-01T12:00:00Z"), "sofar 121");
});
test("lawsByArea: counts every law, orders by those that do more than name something", () => {
  const r = lawsByArea([{ area: "B", naming: true }, { area: "B", naming: true }, { area: "B" }, { area: "A" }, { area: "A" }, { area: null }]);
  assert.deepEqual(r, [{ area: "A", total: 2, naming: 0 }, { area: "B", total: 3, naming: 2 }]);
});
test("leadEntry: latest day, furthest step, then most bills, then latest", () => {
  const e = (key, day, step, n, at) => ({ key, day, step, at, members: n ? Array(n).fill({}) : undefined });
  assert.equal(leadEntry([]), null);
  assert.equal(leadEntry([e("veto", "2026-12-30", "vetoed", 3), e("law", "2026-12-30", "law", 1), e("old", "2026-12-28", "law", 90)]).key, "law");
  assert.equal(leadEntry([e("a", "2026-12-30", "law", 2), e("b", "2026-12-30", "law", 80)]).key, "b");
  assert.equal(leadEntry([e("v1", "2026-12-30", "billVote", 0, "2026-12-30T15:00:00Z"), e("v2", "2026-12-30", "billVote", 0, "2026-12-30T19:00:00Z"), e("n", "2026-12-30", "vote", 0, "2026-12-30T21:00:00Z")]).key, "v2");
});
test("congressAt: the old Congress is in office until noon ET on Jan 3", () => {
  assert.equal(congressAt(new Date("2027-01-02T20:00:00Z")), 119);
  assert.equal(congressAt(new Date("2027-01-03T15:00:00Z")), 119);
  assert.equal(congressAt(new Date("2027-01-03T17:00:00Z")), 120);
  assert.equal(congressAt(new Date("2028-01-03T12:00:00Z")), 120);
});
