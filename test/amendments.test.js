import test from "node:test";
import assert from "node:assert/strict";
import { amendmentRow } from "../scripts/ingest/amendments.mjs";

test("amendmentRow: sponsor, amended bill and action as printed", () => {
  const r = amendmentRow({ number: "6883", chamber: "Senate", purpose: "In the nature of a substitute.", sponsors: [{ bioguideId: "X000001", fullName: "Sen. Example [R-ZZ]" }],
    amendedBill: { type: "HR", number: "2347" }, submittedDate: "2026-11-17T05:00:00Z", latestAction: { actionDate: "2026-11-18", text: "Amendment SA 6883 not agreed to." }, updateDate: "2026-11-19T10:00:00Z" }, 119, "samdt");
  assert.equal(r.sponsor_bioguide_id, "X000001");
  assert.equal(r.amended_bill_type, "hr");
  assert.equal(r.amended_bill_number, 2347);
  assert.equal(r.submitted_date, "2026-11-17");
  assert.equal(r.chamber, "senate");
  assert.equal(r.latest_action_text, "Amendment SA 6883 not agreed to.");
});
