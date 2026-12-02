import test from "node:test";
import assert from "node:assert/strict";
import { buildMemberMedians, serviceDays, yearsMonths } from "../lib/memberMedians.js";

const congresses = [
  { number: 118, start_date: "2023-01-03", end_date: "2025-01-03" },
  { number: 119, start_date: "2025-01-03", end_date: "2027-01-03" },
  { number: 120, start_date: "2027-01-03", end_date: "2029-01-03" },
];
const term = (id, chamber, state, start, end) => ({ bioguide_id: id, chamber, state, start_date: start, end_date: end });

test("service: every term to today, overlaps counted once", () => {
  const t = [term("A", "house", "CA", "2021-01-03", "2023-01-03"), term("A", "senate", "CA", "2022-12-09", "2029-01-03")];
  assert.equal(serviceDays(t, "2023-01-03"), 730);
  assert.deepEqual(yearsMonths(730), { years: 1, months: 11 });
  assert.deepEqual(yearsMonths(731), { years: 2, months: 0 });
});

test("medians: zeros count, short stints and delegates left out, Congresses not begun skipped", () => {
  const terms = [
    term("A", "house", "CA", "2023-01-03", "2027-01-03"),
    term("B", "house", "TX", "2023-01-03", "2027-01-03"),
    term("C", "house", "NY", "2023-01-03", "2027-01-03"),
    term("D", "house", "OH", "2026-10-01", "2027-01-03"),   // under 180 days of the 119th
    term("E", "house", "PR", "2023-01-03", "2027-01-03"),   // Resident Commissioner
    term("S", "senate", "CA", "2019-01-03", "2031-01-03"),
  ];
  const seats = ["A", "B", "C", "D", "E", "S"].map((id) => {
    const t = terms.find((x) => x.bioguide_id === id);
    return { bioguide_id: id, chamber: t.chamber, state: t.state, seat_status: "serving" };
  });
  const billStats = [
    { bioguide_id: "A", congress: 119, chamber: "house", sponsored: 10 },
    { bioguide_id: "B", congress: 119, chamber: "house", sponsored: 4 },
    { bioguide_id: "D", congress: 119, chamber: "house", sponsored: 100 },
    { bioguide_id: "E", congress: 119, chamber: "house", sponsored: 100 },
  ];
  const laws = [{ sponsor_bioguide_id: "A", congress: 119, bill_type: "hr", number: 1 }, { sponsor_bioguide_id: "S", congress: 119, bill_type: "s", number: 2 }];
  const trades = [{ bioguide_id: "A", trades: 50 }, { bioguide_id: "B", trades: 3 }];
  const out = buildMemberMedians({ today: "2026-12-02", builtAt: "x", congresses, terms, seats, billStats, laws, trades });
  const h119 = out.bills.find((b) => b.congress === 119 && b.chamber === "house");
  assert.equal(h119.members, 3);
  assert.equal(h119.introduced, 4);           // 10, 4, 0
  assert.equal(h119.became_law, 0);
  assert.equal(out.bills.find((b) => b.congress === 119 && b.chamber === "senate").became_law, 1);
  assert.ok(!out.bills.some((b) => b.congress === 120));
  assert.equal(out.serving.house.members, 4);  // A B C D; not E
  assert.equal(out.serving.house.trades_since_2025, 1.5); // 50, 3, 0, 0
});
