import { test } from "node:test";
import assert from "node:assert/strict";
import { govTree } from "../src/lib/govTree.js";

test("typical place: five levels, three federal branches, how each office is filled", () => {
  const tree = govTree({ generic: true });
  assert.deepEqual(tree.map((l) => l.id), ["federal", "state", "county", "city", "district"]);
  const fed = tree[0].branches;
  assert.deepEqual(fed.executive.map((o) => [o.key, o.how]), [["president", "electors"], ["vice_president", "electors"], ["cabinet", "appointed"]]);
  assert.deepEqual(fed.legislative.map((o) => [o.key, o.how]), [["us_senator", "you"], ["us_representative", "you"]]);
  assert.equal(fed.judicial[0].how, "appointed");
  // Generic state and local offices don't claim specifics.
  assert.equal(tree[1].branches.executive.find((o) => o.key === "state_officers").how, "varies");
});

test("your officials in Orange County, California: the county's own offices and the CA statewide list", () => {
  const tree = govTree({ place: { state: "CA", city: "los-alamitos" }, covered: { county: true } });
  assert.ok(tree[1].branches.executive.some((o) => o.key === "insurance_commissioner"));
  assert.equal(tree[2].branches.legislative[0].key, "supervisor");
  assert.ok(tree[2].branches.executive.some((o) => o.key === "sheriff_coroner"));
});
