import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seatElections, primaryFor, countByParty, filedLetter } from "../lib/yourSay.js";
import { STATE_NAMES } from "../src/lib/format.js";

const file = JSON.parse(readFileSync(new URL("../public/data/primaries-2028.json", import.meta.url), "utf8"));
const TODAY = "2026-12-01";

test("every state, DC and territory has a primary entry with a source and a check date", () => {
  const want = Object.keys(STATE_NAMES);
  assert.ok(want.length >= 56, "STATE_NAMES covers states, DC and territories");
  for (const st of want) {
    const e = file.states[st];
    assert.ok(e, `entry for ${st}`);
    assert.match(e.source, /^https:\/\//, `${st} source`);
    assert.match(e.checked, /^\d{4}-\d\d-\d\d$/, `${st} checked`);
    assert.ok(e.date === null || /^2028-\d\d-\d\d$/.test(e.date), `${st} date`);
  }
  assert.deepEqual(Object.keys(file.states).filter((s) => !(s in STATE_NAMES)), []);
});

test("a House seat whose term ends in January 2027: that election is held, next is 2028", () => {
  const r = seatElections({ chamber: "house", end_date: "2027-01-03" }, TODAY);
  assert.deepEqual(r.decides, { year: 2026, date: "2026-11-03", held: true });
  assert.deepEqual(r.next, { year: 2028, date: "2028-11-07" });
});

test("Senate seats by class", () => {
  const c3 = seatElections({ chamber: "senate", end_date: "2029-01-03" }, TODAY);
  assert.equal(c3.decides.held, false); assert.equal(c3.next.year, 2028);
  const c1 = seatElections({ chamber: "senate", end_date: "2031-01-03" }, TODAY);
  assert.equal(c1.next.year, 2030);
  const c2 = seatElections({ chamber: "senate", end_date: "2027-01-03" }, TODAY);
  assert.equal(c2.decides.year, 2026); assert.equal(c2.next.year, 2032);
});

test("primary lookup only returns dates for the file's cycle", () => {
  assert.equal(primaryFor(file, "CA", 2028).date, "2028-03-07");
  assert.equal(primaryFor(file, "CA", 2030).date, null);
  assert.equal(primaryFor(file, "TX", 2028).date, null);
  assert.equal(primaryFor(file, "ZZ", 2028), null);
});

test("filed party letters", () => {
  assert.equal(filedLetter("DEMOCRATIC PARTY"), "D");
  assert.equal(filedLetter("REPUBLICAN PARTY"), "R");
  assert.equal(filedLetter("LIBERTARIAN PARTY"), "other");
  assert.equal(filedLetter(null), "other");
  assert.deepEqual(countByParty([{ party: "REPUBLICAN PARTY" }, { party: "GREEN PARTY" }, { party: "DEMOCRATIC PARTY" }, { party: "DEMOCRATIC PARTY" }]), { D: 2, R: 1, other: 1 });
});

import { mapOffices } from "../scripts/ingest/members.mjs";
test("district offices map one row per office, values as published", () => {
  const rows = mapOffices([{ id: { bioguide: "X000001" }, offices: [
    { id: "X000001-town", address: "1 Main St", suite: "Suite 2", city: "Town", state: "CA", zip: "90000", phone: "555-111-2222", latitude: 34.1, longitude: -118.2 },
    { address: "no id, skipped" },
  ] }, { offices: [{ id: "orphan" }] }]);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].bioguide_id, rows[0].office_id, rows[0].suite, rows[0].fax, rows[0].hours], ["X000001", "X000001-town", "Suite 2", null, null]);
});
