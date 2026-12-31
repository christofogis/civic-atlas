import { test } from "node:test";
import assert from "node:assert/strict";
import { signDeadline, whatNext, overrideVotes, congressEnds } from "../lib/whatNext.js";

test("ten days, Sundays excepted: H.R. 185 presented Dec 4, 2026 is due Dec 16", () => {
  assert.equal(signDeadline("2026-12-04"), "2026-12-16");
});

test("a Congress ends Jan 3 of the odd year after it", () => {
  assert.equal(congressEnds(119), "2027-01-03");
});

const bill = { congress: 119, bill_type: "hr", number: 185, presented_date: "2026-12-04" };

test("at the President's desk", () => {
  const w = whatNext(bill, { today: "2026-12-10" });
  assert.equal(w.stage, "desk");
  assert.equal(w.deadline, "2026-12-16");
  assert.equal(w.steps[1].state, "now");
});

test("vetoed, no override vote yet: the House (where it started) is next", () => {
  const w = whatNext({ ...bill, vetoed_date: "2026-12-16" }, { today: "2026-12-17" });
  assert.equal(w.stage, "vetoed");
  assert.equal(w.outcome, "open");
  assert.deepEqual(w.steps.map((s) => s.state), ["done", "now", "later", "later"]);
  assert.equal(w.steps[1].chamber, "house");
});

const v = (chamber, result, yea, nay) => ({ vote_id: `${chamber}-1`, chamber, voted_at: "2026-12-17T15:30:00Z", question: chamber === "house" ? "On Passage, Objections of the President To The Contrary Notwithstanding" : "On Overriding the Veto", result, yea_total: yea, nay_total: nay });

test("override fails in the first chamber: veto stands, the rest is skipped", () => {
  const w = whatNext({ ...bill, vetoed_date: "2026-12-16" }, { today: "2026-12-17", votes: [v("house", "Failed", 248, 177)] });
  assert.equal(w.outcome, "sustained");
  assert.deepEqual(w.steps.map((s) => s.state), ["done", "failed", "skipped", "skipped"]);
  assert.equal(w.steps[1].vote.needed, 284);
});

test("override passes the House: the Senate is next", () => {
  const w = whatNext({ ...bill, vetoed_date: "2026-12-16" }, { today: "2026-12-17", votes: [v("house", "Passed", 400, 20)] });
  assert.equal(w.outcome, "open");
  assert.deepEqual(w.steps.map((s) => s.state), ["done", "done", "now", "later"]);
});

test("both overrides pass: law", () => {
  const w = whatNext({ ...bill, vetoed_date: "2026-12-16" }, { today: "2026-12-18", votes: [v("house", "Passed", 400, 20), v("senate", "Veto Overridden", 90, 8)] });
  assert.equal(w.outcome, "overridden");
});

test("Congress ends with no override: ended", () => {
  const w = whatNext({ ...bill, vetoed_date: "2026-12-16" }, { today: "2027-01-05" });
  assert.equal(w.outcome, "ended");
});

test("override votes compute two-thirds of those voting", () => {
  assert.equal(overrideVotes([v("house", "Failed", 236, 188)])[0].needed, 283);
});

test("not for simple resolutions or bills still in Congress", () => {
  assert.equal(whatNext({ congress: 119, bill_type: "hres", number: 1, presented_date: "2026-12-04" }), null);
  assert.equal(whatNext({ congress: 119, bill_type: "hr", number: 1 }), null);
});

import { deskState } from "../lib/whatNext.js";
import { billStatus } from "../lib/billStatus.js";
import { billTrack } from "../lib/billTrack.js";
test("a bill at the desk when its Congress ends stays open until the deadline (#75)", () => {
  const b = { congress: 119, bill_type: "hr", number: 2001, introduced_date: "2025-03-01", passed_house_date: "2026-12-01", passed_senate_date: "2026-12-10", presented_date: "2026-12-23" };
  assert.equal(deskState(b, "2027-01-04"), "open");
  assert.equal(deskState(b, "2027-01-10"), "unposted");
  assert.equal(deskState(b, "2027-02-10"), null);
  assert.equal(billStatus(b, "2027-01-04"), "moving");
  assert.equal(billStatus(b, "2027-01-10"), null);
  assert.equal(billStatus(b, "2027-02-10"), "stopped");
  assert.equal(billTrack(b, { today: "2027-01-04" }).endedCongress, false);
  assert.equal(billTrack(b, { today: "2027-02-10" }).endedCongress, true);
});
