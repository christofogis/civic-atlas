import { test } from "node:test";
import assert from "node:assert/strict";
import { isNotAnEmployer, employerWords, classifySpellings, containsPattern, fecEmployerUrl, addByMember, addPacByMember, sortRows } from "../lib/employers.js";

test("entries that are not employers", () => {
  for (const s of ["RETIRED", "Retired.", "SELF - EMPLOYED", "SELF EMPLYED", "SELF-EMPOLOYED", "N/A", "NONE", "Not Employed", "Homemaker", "INFORMATION REQUESTED PER BEST EFFORTS", "", null, "student"]) assert.ok(isNotAnEmployer(s), String(s));
  for (const s of ["NVIDIA", "Selfridge Inc", "Student Loan Corp", "Retired Teachers Union"]) assert.ok(!isNotAnEmployer(s), s);
});

test("words", () => {
  assert.deepEqual(employerWords("Nvidia, Corp."), ["NVIDIA", "CORP"]);
  assert.deepEqual(employerWords("AT&T"), ["AT", "AND", "T"]);
});

test("spellings: whole-word matches start checked, the rest are listed, nothing is merged or dropped", () => {
  const found = [{ employer: "NVIDIAN" }, { employer: "NVIDIA CORPORATION" }, { employer: "ENVIDIA" }, { employer: "Nvidia" }, { employer: "THE NVIDIA, INC." }];
  const c = classifySpellings("nvidia", found);
  assert.equal(c.length, 5);
  assert.deepEqual(c.filter((x) => x.whole).map((x) => x.employer), ["Nvidia", "NVIDIA CORPORATION", "THE NVIDIA, INC."]);
  assert.deepEqual(c.filter((x) => !x.whole).map((x) => x.employer), ["ENVIDIA", "NVIDIAN"]);
  // two typed words must be adjacent and in order
  const d = classifySpellings("blue shield", [{ employer: "BLUE CROSS BLUE SHIELD OF CA" }, { employer: "SHIELD BLUE" }, { employer: "BLUE SHIELD" }]);
  assert.deepEqual(d.filter((x) => x.whole).map((x) => x.employer), ["BLUE CROSS BLUE SHIELD OF CA", "BLUE SHIELD"]);
  assert.deepEqual(classifySpellings("", [{ employer: "X" }])[0].whole, false);
});

test("search text is literal", () => {
  assert.equal(containsPattern("50%_x"), "%50\\%\\_x%");
});

test("FEC link names the committee, cycle and every checked spelling", () => {
  const u = new URL(fecEmployerUrl("C00123456", 2026, ["NVIDIA", "NVIDIA CORP"]));
  assert.equal(u.searchParams.get("committee_id"), "C00123456");
  assert.equal(u.searchParams.get("two_year_transaction_period"), "2026");
  assert.deepEqual(u.searchParams.getAll("contributor_employer"), ["NVIDIA", "NVIDIA CORP"]);
});

const cc = (b, cycle, itemized = 100000, committee_id = "C1") => ({ committee_id, cycle, bioguide_id: b, itemized_individual: itemized });
const facts = [
  { employer_id: 1, total: 1000, contributions: 3, cc: cc("A", 2026) },
  { employer_id: 2, total: 500, contributions: 1, cc: cc("A", 2026) },
  { employer_id: 3, total: 9999, contributions: 9, cc: cc("A", 2026) },   // not checked
  { employer_id: 1, total: 250, contributions: 1, cc: cc("A", 2024, 50000) },
  { employer_id: 2, total: 40, contributions: 1, cc: cc("B", 2026, null, "C2") },
];
const names = new Map([[1, "NVIDIA"], [2, "NVIDIA CORP"], [3, "NVIDIAN"]]);

test("totals add up per member and cycle, only for checked spellings", () => {
  const m = addByMember(facts, names, new Set([1, 2]));
  assert.deepEqual(m.get("A")[2026], { committeeId: "C1", total: 1500, contributions: 4, itemized: 100000, spellings: ["NVIDIA", "NVIDIA CORP"] });
  assert.equal(m.get("A")[2024].total, 250);
  assert.equal(m.get("B")[2026].itemized, null);
  assert.equal(addByMember(facts, names, new Set()).size, 0);
});

test("committee gifts add up per member and cycle", () => {
  const rows = [
    { giver_committee_id: "P1", cycle: 2026, bioguide_id: "A", recipient_committee_id: "C1", total: 5000, contributions: 2 },
    { giver_committee_id: "P2", cycle: 2026, bioguide_id: "A", recipient_committee_id: "C1", total: 2500, contributions: 1 },
    { giver_committee_id: "P3", cycle: 2026, bioguide_id: "A", recipient_committee_id: "C1", total: 7, contributions: 1 },
  ];
  const m = addPacByMember(rows, new Set(["P1", "P2"]));
  assert.equal(m.get("A")[2026].total, 7500);
  assert.deepEqual(m.get("A")[2026].givers, ["P1", "P2"]);
});

test("rows open alphabetical; sorting is offered and missing values go last", () => {
  const rows = [
    { id: "1", sortName: "Zed", byCycle: { 2026: { total: 5, itemized: 100 } } },
    { id: "2", sortName: "Abe", byCycle: { 2026: { total: 50, itemized: 100 } } },
    { id: "3", sortName: "Mia", byCycle: { 2026: { total: 5, itemized: 10 } } },
    { id: "4", sortName: "Bo", byCycle: { 2024: { total: 1 } } },
  ];
  assert.deepEqual(sortRows(rows, "").map((r) => r.sortName), ["Abe", "Bo", "Mia", "Zed"]);
  assert.deepEqual(sortRows(rows, "2026:total", true).map((r) => r.sortName), ["Abe", "Mia", "Zed", "Bo"]);
  assert.deepEqual(sortRows(rows, "2026:total", false).map((r) => r.sortName), ["Mia", "Zed", "Abe", "Bo"]);
  assert.deepEqual(sortRows(rows, "2026:share", true).map((r) => r.sortName), ["Abe", "Mia", "Zed", "Bo"]);
});

import { idsForChamber, cyclesFrom, planWork, employerRows } from "../lib/employers.js";

test("candidate IDs are the ones for the chamber served", () => {
  assert.deepEqual(idsForChamber(["H8CA00001", "S6CA00002", "P00000001"], "senate"), ["S6CA00002"]);
  assert.deepEqual(idsForChamber(["H8CA00001", "S6CA00002"], "house"), ["H8CA00001"]);
});

test("cycles: the latest with money and the one before", () => {
  assert.deepEqual(cyclesFrom([{ cycle: 2026, receipts: 5 }, { cycle: 2028, receipts: 0 }, { cycle: 2024, receipts: 1 }]), [2026, 2024]);
  assert.deepEqual(cyclesFrom([]), []);
});

test("work order: unseen first, then unfinished, then the stalest", () => {
  const now = Date.UTC(2026, 11, 8), day = 864e5;
  const members = [
    { bioguide_id: "A", chamber: "house", fec_candidate_ids: ["H1", "S9"] },
    { bioguide_id: "B", chamber: "senate", fec_candidate_ids: ["S2"] },
    { bioguide_id: "C", chamber: "house", fec_candidate_ids: ["H3"] },
  ];
  const summaries = ["H1", "S2", "H3", "S9"].flatMap((c) => [2026, 2024].map((cycle) => ({ fec_candidate_id: c, cycle, receipts: 10 })));
  const known = new Map([
    ["H1|2026", { fetched_at: now - 10 * day }],     // stale (over 6 days)
    ["H1|2024", { fetched_at: now - 30 * day }],     // fresh enough (under 75 days)
    ["S2|2026", { fetched_at: null }],               // committee known, list never read
    ["S2|2024", { fetched_at: now - 100 * day }],    // stale
    ["H3|2026", { fetched_at: now - 2 * day }],      // fresh
  ]);
  const plan = planWork({ members, summaries, known, cycles: [2026, 2024], now });
  assert.deepEqual(plan.map((w) => `${w.cand}|${w.cycle}`), ["H3|2024", "S2|2026", "S2|2024", "H1|2026"]);
  assert.ok(!plan.some((w) => w.cand === "S9"), "a House member's Senate campaign is not read");
});

test("employer rows: placeholders dropped, spellings kept as filed, duplicates added", () => {
  const rows = employerRows([
    { employer: "NVIDIA", total: 100.1, count: 2 }, { employer: "RETIRED", total: 99999, count: 500 }, { employer: null, total: 5, count: 1 },
    { employer: " NVIDIA ", total: 0.2, count: 1 }, { employer: "Nvidia", total: 3, count: 1 },
  ]);
  assert.deepEqual(rows, [{ employer: "NVIDIA", total: 100.3, contributions: 3 }, { employer: "Nvidia", total: 3, contributions: 1 }]);
});

test("committee spellings are compared in each field on its own", () => {
  const items = [{ name: "NVIDIA CORPORATION POLITICAL ACTION COMMITTEE", connected_org: "NVIDIA CORPORATION" }, { name: "FRIENDS OF NVIDIAN", connected_org: null }, { name: "ACME PAC", connected_org: "Acme Nvidia Holdings" }, { name: "CORP", connected_org: "NVIDIA" }];
  const c = classifySpellings("nvidia", items, (x) => [x.name, x.connected_org ?? ""]);
  assert.deepEqual(c.filter((x) => x.whole).map((x) => x.name), ["ACME PAC", "CORP", "NVIDIA CORPORATION POLITICAL ACTION COMMITTEE"]);
  assert.equal(c.length, 4);
});
