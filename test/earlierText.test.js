import { test } from "node:test";
import assert from "node:assert/strict";
import { amendedMap, changedAfter, concurrenceBill } from "../lib/earlierText.js";

test("a vote before the other chamber's amendment was on an earlier text", () => {
  const map = amendedMap([{ congress: 119, bill_type: "hr", number: 6703, version_code: "eas", version_date: "2026-12-15" }]);
  const v = { bill_congress: 119, bill_type: "hr", bill_number: 6703, chamber: "house", voted_at: "2025-12-17T23:27:00Z" };
  assert.deepEqual(changedAfter(v, map), { chamber: "senate", date: "2026-12-15" });
  assert.equal(changedAfter({ ...v, voted_at: "2026-12-18T20:00:00Z" }, map), null);
  assert.equal(changedAfter({ ...v, chamber: "senate" }, map), null);
  assert.equal(changedAfter({ ...v, bill_number: 1 }, map), null);
});

test("a House concurrence resolution counts as the vote on the bill it names", () => {
  const v = { chamber: "house", bill_congress: 119, bill_type: "hres", bill_number: 1704, question: "On Motion to Suspend the Rules and Agree",
    description: "Providing for the concurrence by the House in the Senate amendment to H.R. 6703, with amendments" };
  assert.deepEqual(concurrenceBill(v), { congress: 119, bill_type: "hr", number: 6703 });
  assert.equal(concurrenceBill({ ...v, question: "On Ordering the Previous Question" }), null);
  assert.equal(concurrenceBill({ ...v, description: "Providing for consideration of the bill (H.R. 11244), and providing for disposition of the Senate amendment to the bill (H.R. 2306)" }), null);
});

test("every query behind an earlier-text check asks for the fields it reads", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["src/lib/billPage.js", "src/components/BillGroup.jsx", "src/components/home/Timeline.jsx", "src/pages/Votes.jsx", "src/components/MemberTimeline.jsx", "src/pages/Member.jsx", "src/pages/Quiz.jsx", "src/components/WordsAndVotes.jsx"]) {
    const s = readFileSync(f, "utf8");
    const selects = [...s.matchAll(/select\("([^"]*\bvote_id,[^"]*\bvoted_at[^"]*)"/g)].map((m) => m[1]);
    assert.ok(selects.length, f);
    for (const q of selects) for (const col of ["chamber", "bill_congress", "bill_type", "bill_number"]) assert.ok(new RegExp(`\\b${col}\\b`).test(q), `${f}: ${col}`);
  }
});
