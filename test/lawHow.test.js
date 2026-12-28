import { test } from "node:test";
import assert from "node:assert/strict";
import { lawHow } from "../lib/lawHow.js";

test("how a bill became law", () => {
  assert.equal(lawHow({ became_law_date: "2026-12-23" }), "signed");
  assert.equal(lawHow({ became_law_date: "2026-12-17", vetoed_date: "2026-12-16" }), "override");
  assert.equal(lawHow({ became_law_date: "2026-01-02", latest_action_text: "Became Public Law No: 119-5 without the President's signature." }), "unsigned");
  assert.equal(lawHow({ presented_date: "2026-12-18" }), null);
});
