import { test } from "node:test";
import assert from "node:assert/strict";
import { floorWeekLive } from "../lib/floorWeek.js";

test("a floor week is live through its Friday", () => {
  assert.equal(floorWeekLive("2026-12-21", "2026-12-23"), true);
  assert.equal(floorWeekLive("2026-12-21", "2026-12-25"), true);
  assert.equal(floorWeekLive("2026-12-21", "2026-12-27"), false);
  assert.equal(floorWeekLive("2027-01-04", "2026-12-28"), true);
});
