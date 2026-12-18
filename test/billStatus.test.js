import { test } from "node:test";
import assert from "node:assert/strict";
import { billStatus } from "../lib/billStatus.js";

const T = "2026-12-17";
test("law, moving, stopped, or unshaded", () => {
  assert.equal(billStatus({ congress: 119, became_law_date: "2026-12-12" }, T), "law");
  assert.equal(billStatus({ congress: 119, passed_house_date: "2026-12-01" }, T), "moving");
  assert.equal(billStatus({ congress: 119, reported_date: "2026-06-01" }, T), "moving");
  assert.equal(billStatus({ congress: 119, failed_house_date: "2026-12-16" }, T), "stopped");
  assert.equal(billStatus({ congress: 119, failed_house_date: "2026-05-01", passed_house_date: "2026-06-01" }, T), "moving");
  assert.equal(billStatus({ congress: 119, presented_date: "2026-12-04", vetoed_date: "2026-12-16" }, T), "stopped");
  assert.equal(billStatus({ congress: 119, vetoed_date: "2026-12-16" }, T, "passed"), "moving");
  assert.equal(billStatus({ congress: 119, vetoed_date: "2026-12-16" }, T, "failed"), "stopped");
  assert.equal(billStatus({ congress: 119, vetoed_date: "2026-12-16" }, T, "both"), "law");
  assert.equal(billStatus({ congress: 118, passed_senate_date: "2024-03-01" }, T), "stopped");
  assert.equal(billStatus({ congress: 119, introduced_date: "2025-01-03" }, T), "introduced");
  assert.equal(billStatus({ congress: 118, introduced_date: "2023-01-03" }, T), "introduced");
  assert.equal(billStatus(null, T), null);
});

test("adopted: resolutions and amendments finished without becoming law", () => {
  // Simple resolution: its own chamber is enough, and it stays adopted after the Congress ends.
  assert.equal(billStatus({ congress: 119, bill_type: "sres", passed_senate_date: "2026-12-16" }, T), "adopted");
  assert.equal(billStatus({ congress: 118, bill_type: "hres", passed_house_date: "2024-03-01" }, T), "adopted");
  assert.equal(billStatus({ congress: 119, bill_type: "hres", passed_senate_date: "2026-03-01" }, T), "moving");
  // Concurrent resolution: both chambers.
  assert.equal(billStatus({ congress: 119, bill_type: "hconres", passed_house_date: "a" }, T), "moving");
  assert.equal(billStatus({ congress: 119, bill_type: "hconres", passed_house_date: "a", passed_senate_date: "b" }, T), "adopted");
  // Constitutional amendment: both chambers, no President.
  const amend = { congress: 119, bill_type: "hjres", title: "Proposing an amendment to the Constitution of the United States relative to X." };
  assert.equal(billStatus({ ...amend, passed_house_date: "a", passed_senate_date: "b" }, T), "adopted");
  assert.equal(billStatus({ ...amend, failed_house_date: "2026-12-16" }, T), "stopped");
  // An ordinary joint resolution goes to the President like a bill.
  assert.equal(billStatus({ congress: 119, bill_type: "hjres", title: "Making continuing appropriations", passed_house_date: "a", passed_senate_date: "b" }, T), "moving");
});
