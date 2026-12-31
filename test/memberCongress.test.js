import { test } from "node:test";
import assert from "node:assert/strict";
import { lawVotes, sponsored } from "../lib/memberCongress.js";
import { amendedMap } from "../lib/earlierText.js";

const v = (o) => ({ chamber: "house", bill_congress: 119, bill_type: "hr", question: "On Passage", result: "Passed", ...o });
test("a member's position on a law is their latest vote on the text that became law", () => {
  const amended = amendedMap([{ congress: 119, bill_type: "hr", number: 6703, version_code: "eas", version_date: "2026-12-15" }]);
  const votes = [
    v({ bill_number: 6703, voted_at: "2025-12-17T23:27:00Z", position: "Nay" }),
    v({ bill_type: "hres", bill_number: 1704, voted_at: "2026-12-17T04:15:00Z", position: "Yea", question: "On Motion to Suspend the Rules and Agree", description: "Providing for the concurrence by the House in the Senate amendment to H.R. 6703, with amendments" }),
    v({ bill_number: 5, voted_at: "2026-01-01T12:00:00Z", position: "Not Voting" }),
    v({ bill_number: 6, voted_at: "2026-01-01T12:00:00Z", position: "Yea", result: "Failed" }),
  ];
  const r = lawVotes([6703, 5, 6, 7].map((n) => ({ t: "hr", n })), votes, amended);
  assert.deepEqual(r.map((x) => [x.law.n, x.side]), [[6703, "yes"], [5, "none"]]);
});
test("sponsored bills count by furthest step; simple resolutions are apart", () => {
  const s = sponsored([{ bill_type: "hr", number: 1, introduced_date: "2025-01-03" }, { bill_type: "hr", number: 2, introduced_date: "2025-01-04", passed_house_date: "2025-02-01", passed_senate_date: "2025-03-01", became_law_date: "2025-04-01" },
    { bill_type: "s", number: 3, introduced_date: "2025-01-05", passed_senate_date: "2025-02-01" }, { bill_type: "hres", number: 9 }]);
  assert.deepEqual([s.introduced, s.one, s.both, s.law, s.resolutions, s.bills[0].number], [3, 2, 1, 1, 1, 2]);
});
