import test from "node:test";
import assert from "node:assert/strict";
import { moneyCycle, pickCampaign, median, buildMoneyCompare, mediansFile } from "../lib/moneyCompare.js";

test("cycle: the latest one whose general election has passed", () => {
  assert.equal(moneyCycle("2026-11-03"), 2024);
  assert.equal(moneyCycle("2026-11-04"), 2026);
  assert.equal(moneyCycle("2027-06-01"), 2026);
  assert.equal(moneyCycle("2028-11-08"), 2028);
});

test("campaign: the ID for the office held; others listed, duplicates of the same committee dropped", () => {
  const rows = [
    { fec_candidate_id: "S6XX00001", receipts: "9000000" },
    { fec_candidate_id: "H2XX01001", receipts: "1000" },
    { fec_candidate_id: "H6XX02002", receipts: "1000" },
  ];
  const { main, others } = pickCampaign(rows, "house");
  assert.equal(main.fec_candidate_id, "H2XX01001");
  assert.deepEqual(others.map((o) => o.fec_candidate_id), ["S6XX00001"]);
  assert.equal(pickCampaign([{ fec_candidate_id: "S6XX00001", receipts: 5 }], "house").main, null);
});

test("median: ignores missing values, averages the middle pair", () => {
  assert.equal(median([3, null, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([null]), null);
});

const seat = (id, chamber, state, party) => ({ bioguide_id: id, chamber, state, district: chamber === "house" ? 1 : null, party, seat_status: "serving" });
const fin = (id, fec, receipts, extra = {}) => ({ bioguide_id: id, fec_candidate_id: fec, cycle: 2026, receipts, pac_contributions: receipts / 4, party_contributions: null, candidate_self_funding: 0, debts_owed: 0, coverage_end_date: "2026-11-20", ...extra });

test("build: same fields for every member, alphabetical, medians by chamber without delegates", () => {
  const out = buildMoneyCompare({
    cycle: 2026, builtAt: "x",
    seats: [seat("B000001", "house", "CA", "Republican"), seat("A000001", "house", "TX", "Democrat"), seat("C000001", "house", "GU", "Democrat"), seat("D000001", "senate", "NY", "Independent"), seat("E000001", "house", "OH", "Republican")],
    members: [{ bioguide_id: "A000001", first_name: "Ann", last_name: "Zed" }, { bioguide_id: "B000001", first_name: "Bo", last_name: "Able" },
      { bioguide_id: "C000001", first_name: "Cy", last_name: "Mid" }, { bioguide_id: "D000001", first_name: "Di", last_name: "Sen" }, { bioguide_id: "E000001", first_name: "Ed", last_name: "None" }],
    finance: [fin("A000001", "H6TX01001", 1000), fin("B000001", "H6CA01001", 3000), fin("C000001", "H6GU00001", 99999), fin("D000001", "S6NY00001", 500)],
    bySize: [{ fec_candidate_id: "H6TX01001", cycle: 2026, size_bucket: 0, total: 100 }, { fec_candidate_id: "H6TX01001", cycle: 2026, size_bucket: 200, total: 400 }],
    byState: [{ fec_candidate_id: "H6TX01001", cycle: 2026, state: "TX", total: 300 }, { fec_candidate_id: "H6TX01001", cycle: 2026, state: "CA", total: 100 }],
    outside: [{ fec_candidate_id: "H6TX01001", cycle: 2026, support_oppose: "oppose", total: 50 }],
  });
  assert.deepEqual(out.rows.map((r) => r.id), ["B000001", "C000001", "E000001", "D000001", "A000001"]);
  const a = out.rows.find((r) => r.id === "A000001");
  assert.equal(a.party, "Democrat"); // the money field never overwrites the party
  assert.equal(a.smallShare, 0.1);
  assert.equal(a.pacShare, 0.25);
  assert.equal(a.partyMoney, 0); // empty FEC line: none reported
  assert.equal(a.inStateShare, 0.75);
  assert.equal(a.outsideAgainst, 50);
  const b = out.rows.find((r) => r.id === "B000001");
  assert.equal(b.smallShare, null); // detail not collected, not zero
  assert.equal(b.outsideFor, null);
  assert.equal(out.rows.find((r) => r.id === "E000001").fecId, null);
  assert.equal(out.medians.house.members, 2); // delegate and member without totals left out
  assert.equal(out.medians.house.receipts, 2000);
  assert.equal(out.medians.house.smallShare, 0.1);
  assert.equal(out.medians.senate.receipts, 500);
  assert.equal(out.hasLoans, false);
  assert.equal(a.loansFromCandidate, null);
  assert.deepEqual(Object.keys(mediansFile(out)), ["cycle", "builtAt", "hasLoans", "medians"]);
});

test("loans: shown once any campaign has them, 'none reported' as zero", () => {
  const out = buildMoneyCompare({
    cycle: 2026, builtAt: "x", seats: [seat("A000001", "house", "TX", "Democrat")], members: [],
    finance: [fin("A000001", "H6TX01001", 1000, { loans_from_candidate: 0 })], bySize: [], byState: [], outside: [],
  });
  assert.equal(out.hasLoans, true);
  assert.equal(out.rows[0].loansFromCandidate, 0);
});
