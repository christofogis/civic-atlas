import { test } from "node:test";
import assert from "node:assert/strict";
import { vetoOutcome } from "../src/lib/deskText.js";

const b = { congress: 119, bill_type: "s", number: 296, vetoed_date: "2026-12-30", became_law_date: null };
const yes = (chamber) => ({ chamber, passed: true }), no = (chamber) => ({ chamber, passed: false });

test("a veto stays open to an override through Jan 3, then the Congress has ended", () => {
  assert.equal(vetoOutcome(b, [], "2026-12-31"), null);
  assert.equal(vetoOutcome(b, [], "2027-01-03"), null);
  assert.equal(vetoOutcome(b, [], "2027-01-04"), "There was no override before the 119th Congress ended, so no new law was made.");
  assert.match(vetoOutcome(b, [yes("senate")], "2027-01-04"), /^There was no override/);
});

test("a failed override vote says so; two that passed never read as ended", () => {
  assert.match(vetoOutcome(b, [yes("senate"), no("house")], "2026-12-31"), /fell short of two-thirds/);
  assert.match(vetoOutcome(b, [no("senate")], "2027-01-04"), /fell short of two-thirds/);
  assert.equal(vetoOutcome(b, [yes("senate"), yes("house")], "2027-01-04"), null);
  assert.equal(vetoOutcome({ ...b, became_law_date: "2027-01-02" }, [], "2027-01-04"), null);
});
