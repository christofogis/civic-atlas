import test from "node:test";
import assert from "node:assert/strict";
import { ingestCycles, filerQuery, sortFilers, filerRows, fecCandidateUrl, loadFilers } from "../lib/filers.js";

const TODAY = "2026-12-02";

test("ingest cycles: House next election only; Senate three elections, one per class", () => {
  assert.deepEqual(ingestCycles(new Date("2026-12-02T12:00:00Z")),
    [{ year: 2028, offices: ["H", "S"] }, { year: 2030, offices: ["S"] }, { year: 2032, offices: ["S"] }]);
  // Before Election Day 2028 the next election is still 2028; after it, 2030 starts the window.
  assert.equal(ingestCycles(new Date("2028-06-01T12:00:00Z"))[0].year, 2028);
  assert.equal(ingestCycles(new Date("2028-11-20T12:00:00Z"))[0].year, 2030);
});

test("seat to cycle: every seat maps to a cycle the ingest loads", () => {
  const loaded = new Map(ingestCycles(new Date("2026-12-02T12:00:00Z")).map((c) => [c.year, c.offices]));
  const seats = [
    { chamber: "house", state: "CA", district: 11, end_date: "2027-01-03" },   // elected 2026 -> next 2028
    { chamber: "house", state: "TX", district: 0, end_date: "2029-01-03" },    // will serve to 2029 -> 2028
    { chamber: "senate", state: "CA", end_date: "2029-01-03" },                // class 3 -> 2028 (Padilla)
    { chamber: "senate", state: "CA", end_date: "2031-01-03" },                // class 1 -> 2030 (Schiff)
    { chamber: "senate", state: "TX", end_date: "2027-01-03" },                // class 2, 2026 held -> 2032
    { chamber: "senate", state: "MI", end_date: "2033-01-03" },                // class 2 elected 2026, new term -> 2032
  ];
  assert.deepEqual(seats.map((s) => filerQuery(s, TODAY)?.year), [2028, 2028, 2028, 2030, 2032, 2032]);
  for (const s of seats) {
    const q = filerQuery(s, TODAY);
    assert.ok(loaded.get(q.year)?.includes(q.office), `${s.chamber} ${s.state} ${q.year} is loaded`);
  }
});

test("filerQuery keys: House by district (0 at-large), Senate by state only", () => {
  assert.deepEqual(filerQuery({ chamber: "house", state: "AK", district: 0, end_date: "2027-01-03" }, TODAY),
    { year: 2028, office: "H", state: "AK", district: 0 });
  assert.deepEqual(filerQuery({ chamber: "senate", state: "CA", end_date: "2031-01-03" }, TODAY),
    { year: 2030, office: "S", state: "CA", district: null });
});

test("sort: incumbent first, then first file date, undated last, then name; party never matters", () => {
  const list = [
    { fec_candidate_id: "H3", name: "ZED", party: "DEMOCRATIC PARTY", incumbent_challenge: "Challenger", first_file_date: "2027-03-01" },
    { fec_candidate_id: "H1", name: "ABLE", party: "REPUBLICAN PARTY", incumbent_challenge: "Challenger", first_file_date: "2026-11-10" },
    { fec_candidate_id: "H2", name: "MID", party: "GREEN PARTY", incumbent_challenge: "Incumbent", first_file_date: "2026-12-01" },
    { fec_candidate_id: "H4", name: "NODATE", party: "DEMOCRATIC PARTY", incumbent_challenge: "Open seat", first_file_date: null },
    { fec_candidate_id: "H5", name: "ALSO", party: "REPUBLICAN PARTY", incumbent_challenge: "Challenger", first_file_date: "2026-11-10" },
  ];
  assert.deepEqual(sortFilers(list).map((c) => c.fec_candidate_id), ["H2", "H1", "H5", "H3", "H4"]);
  assert.equal(list[0].fec_candidate_id, "H3", "input not mutated");
  assert.deepEqual(sortFilers(null), []);
});

test("filerRows: letters, status, raised flag, link", () => {
  const [r] = filerRows([{ fec_candidate_id: "S0CA00001", name: "X, Y", party: "DEMOCRATIC PARTY", incumbent_challenge: "Challenger", first_file_date: "2026-11-10", has_raised_funds: false, receipts: null }]);
  assert.equal(r.letter, "D");
  assert.equal(r.hasRaised, false);
  assert.equal(r.receipts, null);
  assert.equal(r.url, fecCandidateUrl("S0CA00001"));
  assert.equal(r.url, "https://www.fec.gov/data/candidate/S0CA00001/");
});

test("loadFilers: reads the right race and reports the last run date", async () => {
  const calls = [];
  const chain = (table, result) => {
    const q = { table, eq: [] };
    calls.push(q);
    const o = { select: () => o, eq: (k, v) => (q.eq.push([k, v]), o), order: () => o, limit: () => o, then: (f) => Promise.resolve(result).then(f) };
    return o;
  };
  const db = { from: (t) => t === "ingest_runs" ? chain(t, { data: [{ finished_at: "2026-12-02T10:00:00Z" }] })
    : chain(t, { data: [{ fec_candidate_id: "A", name: "A", party: "REPUBLICAN PARTY" }], count: 1 }) };
  const r = await loadFilers(db, { chamber: "senate", state: "CA", end_date: "2031-01-03" }, TODAY);
  assert.equal(r.year, 2030);
  assert.equal(r.rows.length, 1);
  assert.equal(r.loaded, true);
  assert.equal(r.updated, "2026-12-02");
  const race = calls.find((c) => c.table === "candidates").eq;
  assert.deepEqual(race, [["election_year", 2030], ["office", "S"], ["state", "CA"]]);
});

import { displayName } from "../lib/filers.js";
test("displayName: reading order, suffixes, titles, particles", () => {
  const cases = {
    "SCHIFF, ADAM": "Adam Schiff",
    "PADILLA, ALEX": "Alex Padilla",
    "SMITH, JOHN JR.": "John Smith Jr.",
    "SMITH JR., JOHN": "John Smith Jr.",
    "JONES, ROBERT III": "Robert Jones III",
    "DE LA CRUZ, MARIA": "Maria De La Cruz",
    "MCDONALD, ANN": "Ann McDonald",
    "O'BRIEN, PAT": "Pat O'Brien",
    "LIEW, SARAH SUN DR.": "Dr. Sarah Sun Liew",
    "DOROTHY, DOMINICK J": "Dominick J Dorothy",
    "GARCIA-LOPEZ, ANA": "Ana Garcia-Lopez",
    "CHER": "Cher",
  };
  for (const [k, v] of Object.entries(cases)) assert.equal(displayName(k), v, k);
});
