import test from "node:test";
import assert from "node:assert/strict";
import { textChanged } from "../lib/textChanged.js";

test("textChanged: the House passing a Senate bill 'as amended' (S. 1353)", () => {
  const b = { bill_type: "s", number: 1353 };
  const votes = [
    { vote_id: "h", chamber: "house", voted_at: "2026-12-17T20:00:00Z", question: "On Motion to Suspend the Rules and Pass, as Amended", result: "Passed" },
    { vote_id: "s", chamber: "senate", voted_at: "2026-12-20T18:00:00Z", question: "On the Motion (Motion to Concur in the House Amendment to S. 1353)", result: "Motion Agreed to" },
  ];
  assert.deepEqual(textChanged(b, votes), { chamber: "house", date: "2026-12-17", vote_id: "h" });
  assert.equal(textChanged(b, [votes[1]]).chamber, "house");
  assert.equal(textChanged(b, [{ ...votes[0], question: "On Passage" }]), null);
  assert.equal(textChanged({ bill_type: "hr" }, [{ ...votes[0] }]), null);
});
