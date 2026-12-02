import { test } from "node:test";
import assert from "node:assert/strict";
import { STAGE_KEYS, billStage, compareByStage, applyStage, rangeDates } from "../lib/billStages.js";

const b = (number, dates, latest) => ({ congress: 119, bill_type: "hr", number, latest_action_date: latest, ...dates });

test("each bill falls in exactly one stage, furthest milestone first", () => {
  assert.deepEqual(STAGE_KEYS, ["law", "vetoed", "president", "both", "senate", "house", "reported", "introduced"]);
  assert.equal(billStage(b(1, { passed_house_date: "x", passed_senate_date: "y", presented_date: "z", became_law_date: "w" })), "law");
  assert.equal(billStage(b(2, { passed_house_date: "x", passed_senate_date: "y", presented_date: "z", vetoed_date: "v" })), "vetoed");
  assert.equal(billStage(b(3, { passed_house_date: "x", passed_senate_date: "y", presented_date: "z" })), "president");
  assert.equal(billStage(b(2347, { reported_date: "r", passed_house_date: "2026-04-27", passed_senate_date: "2026-11-19" })), "both");
  assert.equal(billStage(b(5, { passed_senate_date: "y" })), "senate");
  assert.equal(billStage(b(6, { reported_date: "r", passed_house_date: "x" })), "house");
  assert.equal(billStage(b(7, { reported_date: "r" })), "reported");
  assert.equal(billStage(b(8, {})), "introduced");
});

test("ordering: furthest along first, then most recent action, then number", () => {
  const rows = [
    b(10, {}, "2026-11-30"),
    b(11, { passed_house_date: "x" }, "2026-11-01"),
    b(12, { passed_senate_date: "y" }, "2026-10-01"),
    b(13, { passed_house_date: "x", passed_senate_date: "y" }, "2026-09-01"),
    b(14, { became_law_date: "w" }, "2026-08-01"),
    b(15, { passed_house_date: "x" }, "2026-11-20"),
    b(16, { reported_date: "r" }, "2026-11-29"),
  ];
  assert.deepEqual([...rows].sort(compareByStage).map((r) => r.number), [14, 13, 12, 15, 11, 16, 10]);
});

test("applyStage turns a stage into null / not-null filters", () => {
  const calls = [];
  const q = { is: (c, v) => (calls.push(`${c} is ${v}`), q), not: (c, op, v) => (calls.push(`${c} not ${op} ${v}`), q) };
  applyStage(q, "senate");
  assert.deepEqual(calls, ["became_law_date is null", "vetoed_date is null", "presented_date is null", "passed_house_date is null", "passed_senate_date not is null"]);
});

test("date ranges", () => {
  assert.deepEqual(rangeDates("30d", { today: "2026-12-02" }), { from: "2026-11-02", to: null });
  assert.deepEqual(rangeDates("7d", { today: "2026-03-03" }), { from: "2026-02-24", to: null });
  assert.deepEqual(rangeDates("congress", { today: "2026-12-02" }), { from: null, to: null });
  assert.deepEqual(rangeDates("custom", { today: "2026-12-02", from: "2026-01-01", to: "bad" }), { from: "2026-01-01", to: null });
});
