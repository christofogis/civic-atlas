import { test } from "node:test";
import assert from "node:assert/strict";
import { vacatedEarly } from "../lib/seatVacancy.js";

test("a congressional term ending off Jan 3 is a vacancy", () => {
  assert.equal(vacatedEarly({ chamber: "house", end_date: "2026-12-21" }), true);
  assert.equal(vacatedEarly({ chamber: "senate", end_date: "2027-01-03" }), false);
  assert.equal(vacatedEarly({ chamber: "state_lower", end_date: "2026-12-07" }), false);
});
