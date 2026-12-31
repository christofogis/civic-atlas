import { test } from "node:test";
import assert from "node:assert/strict";
import { billProgress } from "../lib/billprogress.js";

const a = (actionDate, actionCode, text, code = "9") => ({ actionDate, actionCode, text, sourceSystem: { code } });

test("H.R. 1 (119th) milestones", () => {
  const p = billProgress([
    a("2025-05-20", "1010", "reported an original measure"),
    a("2025-05-22", "8000", "Passed/agreed to in House"),
    a("2025-05-22", "H37100", "On passage Passed", "2"),
    a("2025-07-01", "17000", "Passed/agreed to in Senate"),
    a("2025-07-03", "28000", "Presented to President."),
    a("2025-07-04", "36000", "Signed by President."),
    a("2025-07-04", "36000", "Became Public Law No: 119-21."),
  ], { item: undefined, type: "Public Law", number: "119-21" });
  assert.equal(p.passed_house_date, "2025-05-22");
  assert.equal(p.passed_senate_date, "2025-07-01");
  assert.equal(p.presented_date, "2025-07-03");
  assert.equal(p.became_law_date, "2025-07-04");
  assert.equal(p.law_number, "Public Law 119-21");
  assert.equal(p.reported_date, null);
});

test("signed by the President is enactment, before a law number exists; earliest date wins", () => {
  const p = billProgress([a("2025-07-04", "36000", "Signed by President."), a("2024-03-01", "5000", "Reported"), a("2024-02-01", "5000", "Reported")]);
  assert.equal(p.became_law_date, "2025-07-04");
  assert.equal(p.law_number, null);
  assert.equal(billProgress([a("2025-07-04", "36000", "Signed by President of the Senate pro tempore.")]).became_law_date, null);
  assert.equal(p.reported_date, "2024-02-01");
});

import { fastProgress, keepNewer } from "../lib/billprogress.js";

test("fastProgress reads the clerk's veto entry before the LoC code exists", () => {
  const p = fastProgress([
    { actionDate: "2026-12-04", actionCode: "28000", sourceSystem: { code: 9 }, text: "Presented to President." },
    { actionDate: "2026-12-16", actionCode: "H8D000", sourceSystem: { code: 2, name: "House floor actions" }, text: "DEBATE - The Chair announced that the objections of the President to H.R. 185 would be spread at large upon the Journal" },
    { actionDate: "2026-12-16", actionCode: "H8D000", sourceSystem: { code: 2 }, text: "POSTPONED CONSIDERATION OF VETO MESSAGE - The Chair announced..." },
  ]);
  assert.equal(p.presented_date, "2026-12-04");
  assert.equal(p.vetoed_date, "2026-12-16");
  assert.equal("law_number" in p, false);
});

test("keepNewer never lets an older bulk file erase a milestone or move the latest action back", () => {
  const stored = { vetoed_date: "2026-12-16", latest_action_date: "2026-12-17", latest_action_text: "Override vote" };
  const fromFile = { vetoed_date: null, presented_date: "2026-12-04", latest_action_date: "2026-12-04", latest_action_text: "Presented to President." };
  const out = keepNewer(fromFile, stored);
  assert.equal(out.vetoed_date, "2026-12-16");
  assert.equal(out.presented_date, "2026-12-04");
  assert.equal(out.latest_action_text, "Override vote");
  assert.deepEqual(keepNewer({ latest_action_date: "2026-12-18", latest_action_text: "x" }, stored).latest_action_text, "x");
});

test("a private law counts as enactment whatever its action code", () => {
  assert.equal(billProgress([a("2026-03-26", "41000", "Became Private Law No: 119-1.")]).became_law_date, "2026-03-26");
});
