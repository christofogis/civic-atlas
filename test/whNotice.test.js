import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNotice, congressOn } from "../lib/whNotice.js";

test("reads bills, action and date from a notice", () => {
  const r = parseNotice("Congressional Bills H.R. 8481 and H.R. 9237 Signed into Law", "On Monday, December 28, 2026, the President signed into law: H.R. 8481, …");
  assert.deepEqual(r.map((x) => `${x.bill_type}${x.number} ${x.action} ${x.action_date}`), ["hr8481 signed 2026-12-28", "hr9237 signed 2026-12-28"]);
  assert.deepEqual(parseNotice("Congressional Bills H.J. Res 133 and S. 356 Signed into Law", "On Tuesday, December 2, 2025, the President signed into law:").map((x) => x.bill_type + x.number), ["hjres133", "s356"]);
  const v = parseNotice("Congressional Bill H.R. 185 Vetoed", "TO THE HOUSE OF REPRESENTATIVES: I am returning … DONALD J. TRUMP THE WHITE HOUSE, \n December 16, 2026. ")[0];
  assert.equal(v.action, "vetoed"); assert.equal(v.action_date, "2026-12-16");
  assert.deepEqual(parseNotice("Presidential Message on …", "x"), []);
});

test("congress from a date", () => {
  assert.equal(congressOn("2026-12-28"), 119);
  assert.equal(congressOn("2025-01-02"), 118);
  assert.equal(congressOn("2025-01-03"), 119);
  assert.equal(congressOn("2027-01-05"), 120);
});
