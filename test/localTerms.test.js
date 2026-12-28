import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTerms } from "../lib/localTerms.js";

test("a seat switches to its certified winner after the term ends", () => {
  const d = { supervisors: [{ district: 4, name: "A", role: "chair", term_end: "2027-01-04", next: { name: "B", term_start: "2027-01-04", term_end: "2031-01-06" } }, { district: 1, name: "C", term_end: "2029-01-01" }] };
  assert.equal(resolveTerms(d, "2027-01-04").supervisors[0].name, "A");
  const after = resolveTerms(d, "2027-01-05").supervisors;
  assert.equal(after[0].name, "B"); assert.equal(after[0].role, undefined); assert.equal(after[0].term_end, "2031-01-06");
  assert.equal(after[1].name, "C");
});
