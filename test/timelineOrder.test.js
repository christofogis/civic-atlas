import test from "node:test";
import assert from "node:assert/strict";
import { sortKey } from "../src/lib/timelineOrder.js";

test("sortKey: an 11:25 PM ET vote sorts after a 2:21 PM vote the same ET day", () => {
  const late = { at: "2026-12-17T04:25:00Z", day: "2026-12-16" }, mid = { at: "2026-12-16T19:21:00Z", day: "2026-12-16" };
  assert.ok(sortKey(late) > sortKey(mid));
  const veto = { day: "2026-12-16" };
  assert.ok(sortKey(veto) > sortKey(late) && sortKey(veto) < sortKey({ at: "2026-12-17T14:00:00Z", day: "2026-12-17" }));
});
