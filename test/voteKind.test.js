import { test } from "node:test";
import assert from "node:assert/strict";
import { positionMeaning } from "../src/lib/voteKind.js";

test("what a position meant, by the kind of vote", () => {
  assert.equal(positionMeaning({ question: "On Passage" }, "Yea"), "to pass it");
  assert.equal(positionMeaning({ question: "On Passage" }, "Nay"), "against passing it");
  assert.equal(positionMeaning({ question: "On the Cloture Motion" }, "Yea"), "to end debate and move toward a final vote");
  assert.equal(positionMeaning({ question: "On Motion to Table" }, "Nay"), "against setting it aside");
  assert.equal(positionMeaning({ question: "On the Nomination" }, "Yea"), "to confirm the nominee");
  assert.equal(positionMeaning({ chamber: "house", question: "On Agreeing to the Resolution", description: "Providing for consideration of H.R. 1" }, "Aye"), "to adopt the terms for debating another bill");
  assert.equal(positionMeaning({ question: "On Passage" }, "Not Voting"), "didn't vote");
  assert.equal(positionMeaning({ question: "Election of the Speaker" }, "Jeffries"), null);
});

import { totalsMismatch } from "../scripts/ingest/votes.mjs";
test("totalsMismatch compares stored positions with the vote's printed totals", () => {
  const rows = (y, n) => [...Array(y).fill({ position_category: "yes" }), ...Array(n).fill({ position_category: "no" })];
  const vote = { yea_total: 2, nay_total: 1, present_total: 0, not_voting_total: 0 };
  assert.equal(totalsMismatch(vote, rows(2, 1)), null);
  assert.match(totalsMismatch(vote, rows(1, 1)), /yes 1\/2/);
  assert.equal(totalsMismatch({}, rows(1, 1)), null);
  assert.equal(totalsMismatch(vote, [{ position_category: "other" }]), null);
});

test("the Senate's 'On Overriding the Veto' is a final vote", async () => {
  const { isFinal } = await import("../src/lib/voteKind.js");
  assert.equal(isFinal({ chamber: "senate", question: "On Overriding the Veto", result: "Veto Overridden" }), true);
});
