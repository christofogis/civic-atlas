import test from "node:test";
import assert from "node:assert/strict";
import { medianOf, shareOf, buildRows, groupSummary, chamberSummary, sortRows, parseState, buildSearch, comparePath, rosterIds } from "../lib/moneyGroup.js";

test("median counts zeros: three zeros and one 40 is 0, not 40", () => {
  assert.equal(medianOf([0, 0, 0, 40]), 0);
  assert.equal(medianOf([0, 0, 40, 100]), 20);
  assert.equal(medianOf([100, 0, 50]), 50);
  assert.equal(medianOf([]), null);
});

test("share of the context total; none when there is no total to compare with", () => {
  assert.equal(shareOf(50, 1000), 0.05);
  assert.equal(shareOf(0, 1000), 0);
  assert.equal(shareOf(50, 0), null);
  assert.equal(shareOf(50, null), null);
});

const members = [
  { id: "B", name: "B Two", last_name: "Two", first_name: "B", party: "Republican", chamber: "house" },
  { id: "A", name: "A One", last_name: "One", first_name: "A", party: "Democrat", chamber: "house" },
  { id: "C", name: "C Three", last_name: "Three", first_name: "C", party: "Republican", chamber: "house" },
];
const figures = [
  { id: "A", cycle: 2026, link_id: "C1", total: "150", gifts: 3, context: "1000", labels: ["NVIDIA"] },
  { id: "B", cycle: 2026, link_id: "C2", total: 0, gifts: 0, context: 500, labels: [] },
  { id: "A", cycle: 2024, link_id: "C4", total: 0, gifts: 0, context: 900, labels: [] },
];

test("every member is a row; a committee not yet read is missing, not zero", () => {
  const rows = buildRows(members, figures);
  assert.equal(rows.length, 3);
  assert.equal(rows.find((r) => r.id === "C").byCycle[2026], undefined);
  assert.equal(rows.find((r) => r.id === "B").byCycle[2026].total, 0);
  assert.equal(rows.find((r) => r.id === "A").byCycle[2026].share, 0.15);
});

test("group summary counts only members read, zeros included in the median", () => {
  const s = groupSummary(buildRows(members, figures), 2026);
  assert.deepEqual(s, { members: 3, counted: 2, receiving: 1, total: 150, median: 75, gifts: 3 });
});

test("sorting: alphabetical by last name by default; columns put unread members last", () => {
  const rows = buildRows(members, figures);
  assert.deepEqual(sortRows(rows, "name", false).map((r) => r.id), ["A", "C", "B"]);
  assert.deepEqual(sortRows(rows, "2026:total", true).map((r) => r.id), ["A", "B", "C"]);
  assert.deepEqual(sortRows(rows, "2026:total", false).map((r) => r.id), ["B", "A", "C"]);
});

test("chamber summary from the function's rows", () => {
  const chambers = [{ chamber: "house", cycle: 2026, members: 4, receiving: 3, total: "200", median: "25", voting_members: 435 }];
  assert.deepEqual(chamberSummary(chambers, "house", 2026), { members: 4, receiving: 3, total: 200, median: 25, votingMembers: 435 });
  assert.equal(chamberSummary(chambers, "senate", 2026), null);
  assert.equal(chamberSummary(chambers, "house", 2024), null);
});

test("URL state: parsed with validation, rebuilt in a fixed order", () => {
  const p = new URLSearchParams("hearing=123&employer=nvidia&employer_ids=5,3,x,3&sort=2026:total&dir=desc");
  const s = parseState(p);
  assert.deepEqual(s.employerIds, [5, 3]);
  assert.equal(s.hearing, "123");
  assert.equal(s.by, "employer");
  assert.equal(buildSearch(s), "hearing=123&employer=nvidia&employer_ids=3%2C5&sort=2026%3Atotal&dir=desc");
  assert.equal(buildSearch(parseState(new URLSearchParams(buildSearch(s)))), buildSearch(s));
});

test("URL state: committee and Congress, PAC mode, junk dropped", () => {
  const s = parseState(new URLSearchParams("committee=HSAP01&congress=119&pac_ids=C00000001,bad&pac=acme"));
  assert.equal(s.by, "pac");
  assert.deepEqual(s.pacIds, ["C00000001"]);
  assert.equal(comparePath(s), "/money/compare?committee=HSAP01&congress=119&by=pac&pac=acme&pac_ids=C00000001");
  const bad = parseState(new URLSearchParams("hearing=abc&committee=nope&congress=50&sort=evil&employer_ids=1"));
  assert.equal(bad.hearing, ""); assert.equal(bad.committee, ""); assert.equal(bad.congress, null); assert.equal(bad.sort, "");
  assert.equal(comparePath({ by: "employer" }), "/money/compare");
});

test("a hearing's roster tries the subcommittee before the full committee", () => {
  assert.deepEqual(rosterIds(["HSAP", "HSAP01"]), ["HSAP01", "HSAP"]);
});
