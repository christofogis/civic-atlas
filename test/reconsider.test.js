import test from "node:test";
import assert from "node:assert/strict";
import { parseReconsider, sessionOn } from "../lib/reconsider.js";

test("parseReconsider: senator and roll call as printed", () => {
  assert.deepEqual(parseReconsider("Motion by Senator Thune to reconsider the vote by which cloture on the motion to proceed to the measure was not invoked (Record Vote No. 300) entered."), { senator: "Thune", state: null, roll: 300 });
  assert.deepEqual(parseReconsider("Motion by Senator Scott (FL) to reconsider the vote by which the motion was not agreed to (Record Vote No. 12) entered in Senate."), { senator: "Scott", state: "FL", roll: 12 });
  assert.equal(parseReconsider("Motion to reconsider laid on the table Agreed to without objection."), null);
  assert.equal(sessionOn(119, "2026-12-09"), 2);
  assert.equal(sessionOn(119, "2025-03-01"), 1);
});
