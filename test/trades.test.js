import { test } from "node:test";
import assert from "node:assert/strict";
import { addRanges, isLate, lateCount, periodBounds, rangeText, sortRows } from "../lib/trades.js";

test("range sums add lower bounds and upper bounds separately", () => {
  const r = addRanges([{ min: 1001, max: 15000 }, { min: 15001, max: 50000 }, { min: 1001, max: 15000 }]);
  assert.deepEqual(r, { min: 17003, max: 80000, open: 0 });
  assert.equal(rangeText(r), "$17,003 – $80,000");
});

test("a range with no upper limit makes the upper sum unknown, never a made-up number", () => {
  const r = addRanges([{ min: 1001, max: 15000 }, { min: 1000001, max: null }]);
  assert.equal(r.max, null);
  assert.equal(r.open, 1);
  assert.equal(r.min, 1001002);
  assert.equal(rangeText(r), "at least $1,001,002");
});

test("no trades sum to $0", () => {
  assert.deepEqual(addRanges([]), { min: 0, max: 0, open: 0 });
});

test("exact amounts (some Senate rows) add as a range of one value", () => {
  assert.equal(rangeText(addRanges([{ min: 224, max: 224 }])), "$224");
});

test("reported after 45 days: over 45, original filings only", () => {
  const t = (days_to_file, is_amendment = false) => ({ days_to_file, is_amendment });
  assert.equal(isLate(t(45)), false);
  assert.equal(isLate(t(46)), true);
  assert.equal(isLate(t(46, true)), false);
  assert.equal(isLate(t(-3)), false);
  assert.equal(isLate({ days_to_file: null, is_amendment: false }), false);
  assert.equal(lateCount([t(10), t(45), t(46), t(120), t(200, true)]), 2);
});

test("periods", () => {
  const today = new Date("2026-12-01T12:00:00Z");
  assert.deepEqual(periodBounds("year", today), { from: "2026-01-01", to: "2026-12-01" });
  assert.deepEqual(periodBounds("12m", today), { from: "2025-12-02", to: "2026-12-01" });
  assert.deepEqual(periodBounds("119", today), { from: "2025-01-03", to: "2026-12-01" });
  assert.deepEqual(periodBounds("all", today), { from: null, to: null });
});

test("sorting breaks ties by name and puts missing values last", () => {
  const rows = [{ n: "B", v: 2 }, { n: "A", v: 2 }, { n: "C", v: null }, { n: "D", v: 5 }];
  const names = (dir) => sortRows(rows, (r) => r.v, dir, (r) => r.n).map((r) => r.n).join("");
  assert.equal(names("desc"), "DABC");
  assert.equal(names("asc"), "ABDC");
});
