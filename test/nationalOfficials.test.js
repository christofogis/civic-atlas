import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nationalOfficials } from "../src/lib/offices.js";
import { rosterMap, justicePath } from "../src/lib/court.js";

test("nationalOfficials: President, VP, 15 department heads, nine justices with the Chief first", () => {
  const exec = JSON.parse(readFileSync("public/data/federal-executive.json", "utf8"));
  const justices = JSON.parse(readFileSync("public/data/justices.json", "utf8"));
  const keys = rosterMap(justices);
  const out = nationalOfficials(exec, justices, justicePath, (j) => [...keys].find(([, v]) => v === j)?.[0]);
  assert.equal(out.president.length, 1);
  assert.equal(out.vice_president.length, 1);
  assert.equal(out.cabinet.length, 15);
  assert.equal(out.scotus.length, 9);
  assert.equal(out.scotus[0].role, "Chief Justice");
  assert.ok(out.scotus.every((j) => j.to?.startsWith("/court/justice/")));
});
