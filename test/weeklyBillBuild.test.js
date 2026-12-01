import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildWeeklyBill, BILL_COLS, FIRST_WEEK, todayEastern } from "../scripts/data/weekly-bill.mjs";
import { weeklyPicks, lastCompletedWeek } from "../lib/weeklyBill.js";

const bill = (number, f = {}, bill_type = "hr") => ({ congress: 119, bill_type, number, title: `Bill ${number}`, ...f });
const vote = (id, b, day, question, extra = {}) => ({
  vote_id: id, chamber: extra.chamber ?? "house", voted_at: `${day}T20:00:00Z`, question, result: extra.result ?? "Passed",
  bill_congress: b.congress, bill_type: b.bill_type, bill_number: b.number,
});
const PASS = "On Motion to Suspend the Rules and Pass";

// H.R. 1 passes the House by roll call Apr 1 (week of Mar 28), its second chamber the week of Nov 14
// and becomes law the week of Nov 21; H.R. 50 passes the House the week of Nov 21. Nothing qualifies
// the week of Nov 28. Worked out from the first week of coverage, H.R. 1 is March's pick and is skipped later.
const a = bill(1, { short_title: "Short", passed_house_date: "2026-04-01", passed_senate_date: "2026-11-18", became_law_date: "2026-11-25", law_number: "119-90", sponsor_bioguide_id: "X000001" });
const z = bill(50, { passed_house_date: "2026-11-24" });
const votes = [vote("a1", a, "2026-04-01", PASS), vote("z1", z, "2026-11-24", PASS)];

test("the file: latest completed week, weeks with a pick newest first, the rule's picks unchanged", () => {
  const f = buildWeeklyBill([a, z], votes, { today: "2026-12-07" }); // a Monday: last completed week began Nov 28
  assert.equal(f.first_week, FIRST_WEEK);
  assert.equal(f.latest, "2026-11-28");
  // Weeks without a pick (Nov 28, Nov 14, and the rest) are left out; H.R. 1 isn't picked twice.
  assert.deepEqual(f.picks.map((p) => [p.week, p.pick.bill.number, p.pick.outcome]), [["2026-11-21", 50, "first"], ["2026-03-28", 1, "first"]]);
  // Same picks as the rule worked out directly from the first week of coverage.
  const direct = weeklyPicks([a, z], votes, { from: FIRST_WEEK, to: f.latest }).filter((w) => w.pick);
  assert.deepEqual(f.picks.map((p) => [p.week, p.pick.vote_id, p.pick.rollCalls, p.pick.tier]),
    direct.map((w) => [w.week, w.pick.vote_id, w.pick.rollCalls, w.pick.tier]));
});

test("each pick carries only what the pages need, with every bill column present", () => {
  const f = buildWeeklyBill([a, z], votes, { today: "2026-12-07" });
  const p = f.picks[1].pick;
  assert.deepEqual(Object.keys(p).sort(), ["bill", "outcome", "rollCalls", "tier", "vote_id"]);
  assert.deepEqual(Object.keys(p.bill), BILL_COLS);
  assert.equal(p.bill.short_title, "Short");
  assert.equal(p.bill.vetoed_date, null);          // missing columns become null, not undefined
  assert.equal("sponsor_bioguide_id" in p.bill, false);
  // JSON round trip keeps it the same (what the browser reads).
  assert.deepEqual(JSON.parse(JSON.stringify(f)), f);
});

test("before any week qualifies there are no picks; a week under way never has one", () => {
  assert.deepEqual(buildWeeklyBill([], [], { today: "2026-12-07" }).picks, []);
  // On Friday Nov 27 the week of Nov 21 is still under way, so H.R. 50 isn't picked yet.
  const f = buildWeeklyBill([a, z], votes, { today: "2026-11-27" });
  assert.equal(f.latest, lastCompletedWeek("2026-11-27"));
  assert.deepEqual(f.picks.map((p) => p.week), ["2026-03-28"]);
});

test("today is the date in Washington", () => {
  assert.equal(todayEastern(new Date("2026-11-21T03:00:00Z")), "2026-11-20");
});

test("the home card and story page read the published file, not the bill and vote tables", () => {
  for (const f of ["src/lib/weeklyBill.js", "src/components/HomeWeeklyBill.jsx"]) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(s, /from\(["']bills["']\)|from\(["']votes["']\)|lib\/db\.js/, f);
  }
  assert.match(readFileSync(new URL("../src/lib/weeklyBill.js", import.meta.url), "utf8"), /\/data\/weekly-bill\.json/);
});
