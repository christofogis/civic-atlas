import { test } from "node:test";
import assert from "node:assert/strict";
import { weekOf, weekEnd, lastCompletedWeek, weeksBetween, weekEvent, rankWeek, weeklyPicks, currentPick } from "../lib/weeklyBill.js";

// Week of Sat Nov 14 – Fri Nov 20, 2026.
const MON = "2026-11-14";
const bill = (number, f = {}, bill_type = "hr") => ({ congress: 119, bill_type, number, ...f });
// A roll call at 3pm Eastern on a day (20:00 UTC in November).
const vote = (id, b, day, question, extra = {}) => ({
  vote_id: id, chamber: extra.chamber ?? "house", voted_at: `${day}T20:00:00Z`, question, result: extra.result ?? "Passed",
  description: extra.description ?? "", bill_congress: b.congress, bill_type: b.bill_type, bill_number: b.number,
});
const PASS = "On Motion to Suspend the Rules and Pass";

test("weeks run Saturday to Friday", () => {
  assert.equal(weekOf("2026-11-14"), "2026-11-14"); // Saturday
  assert.equal(weekOf("2026-11-16"), "2026-11-14"); // Monday
  assert.equal(weekOf("2026-11-20"), "2026-11-14"); // Friday
  assert.equal(weekOf("2026-11-21"), "2026-11-21");
  assert.equal(weekEnd(MON), "2026-11-20");
  // On a Saturday the week that ended the day before is ready.
  assert.equal(lastCompletedWeek("2026-11-21"), "2026-11-14");
  assert.equal(lastCompletedWeek("2026-11-20"), "2026-11-07");
  assert.equal(lastCompletedWeek("2026-11-30"), "2026-11-21");
  // The week holding Jan 3, 2023 (the start of coverage) began Dec 31, 2022.
  assert.equal(weekOf("2023-01-03"), "2022-12-31");
  assert.deepEqual(weeksBetween("2026-10-31", "2026-11-14"), ["2026-11-14", "2026-11-07", "2026-10-31"]);
});

test("a roll call's day is its Eastern day", () => {
  const b = bill(1, { passed_senate_date: "2026-11-16" }, "s");
  // 02:30 UTC Nov 17 is 9:30pm Nov 16 in Washington: that day's passage vote, this week.
  const v = { ...vote("s1", b, "2026-11-17", "On Passage of the Bill", { chamber: "senate" }), voted_at: "2026-11-17T02:30:00Z" };
  assert.equal(weekEvent(b, [v], MON)?.tier, "first");
  // 02:30 UTC Saturday Nov 14 is Friday Nov 13 in Washington: the week before, so not this week's.
  const early = { ...v, voted_at: "2026-11-14T02:30:00Z" };
  assert.equal(weekEvent(bill(1, { passed_senate_date: "2026-11-13" }, "s"), [early], MON), null);
});

test("eligibility: only measures that can become law, with a recorded passage roll call by the week's end", () => {
  const law = bill(10, { passed_house_date: "2026-03-01", passed_senate_date: "2026-09-01", became_law_date: "2026-11-18" });
  // Became law this week, but passed both chambers by voice vote: no roll call to show.
  assert.equal(weekEvent(law, [], MON), null);
  // Only a procedural roll call on it: still not eligible.
  assert.equal(weekEvent(law, [vote("p", law, "2026-03-01", "On Motion to Recommit")], MON), null);
  // A passage roll call months earlier makes it eligible.
  assert.equal(weekEvent(law, [vote("h", law, "2026-03-01", PASS)], MON)?.tier, "law");
  // A passage roll call after the week ends doesn't count (a past week's pick stays put).
  assert.equal(weekEvent(law, [vote("late", law, "2026-11-30", PASS)], MON), null);
  // Simple resolutions are never picked, even when adopted by roll call.
  const res = bill(5, { passed_house_date: "2026-11-17" }, "hres");
  assert.equal(weekEvent(res, [vote("r", res, "2026-11-17", "On Agreeing to the Resolution")], MON), null);
});

test("tiers: law or veto, second chamber, first chamber on a roll call, failed passage", () => {
  const law = bill(1, { passed_house_date: "2026-05-01", passed_senate_date: "2026-10-01", became_law_date: "2026-11-20" });
  const vetoed = bill(2, { passed_house_date: "2026-05-01", passed_senate_date: "2026-10-01", vetoed_date: "2026-11-20" });
  const second = bill(3, { passed_house_date: "2026-05-01", passed_senate_date: "2026-11-19" });
  const first = bill(4, { passed_house_date: "2026-11-18" });
  const firstVoice = bill(5, { passed_house_date: "2026-11-18" });
  const failed = bill(6, { failed_house_date: "2026-11-18" });
  const votes = [
    vote("a", law, "2026-05-01", PASS), vote("b", vetoed, "2026-05-01", PASS), vote("c", second, "2026-05-01", PASS),
    vote("d", first, "2026-11-18", PASS),
    vote("e", firstVoice, "2026-03-01", "On Passage", { result: "Failed" }), // an earlier attempt, failed
    vote("f", failed, "2026-11-18", PASS, { result: "Failed" }),
  ];
  const byId = (b) => votes.filter((v) => v.bill_number === b.number);
  assert.equal(weekEvent(law, byId(law), MON).tier, "law");
  assert.equal(weekEvent(vetoed, byId(vetoed), MON).tier, "law");
  // The top tier says which of the two happened.
  assert.equal(weekEvent(law, byId(law), MON).outcome, "law");
  assert.equal(weekEvent(vetoed, byId(vetoed), MON).outcome, "vetoed");
  assert.equal(weekEvent(second, byId(second), MON).outcome, "second");
  assert.equal(weekEvent(second, byId(second), MON).tier, "second");
  assert.equal(weekEvent(first, byId(first), MON).tier, "first");
  // Passed this week by voice vote: no passage roll call that week, so it doesn't rank as a first-chamber passage.
  assert.equal(weekEvent(firstVoice, byId(firstVoice), MON), null);
  assert.equal(weekEvent(failed, byId(failed), MON).tier, "failed");
  const ranked = rankWeek([failed, first, second, vetoed, law], votes, MON).map((c) => c.bill.number);
  // Law and veto share the top tier; ties go to roll calls that week (none), then type, then number.
  assert.deepEqual(ranked, [1, 2, 3, 4, 6]);
});

test("both chambers in the same week counts as passing the second chamber", () => {
  const b = bill(7, { passed_house_date: "2026-11-16", passed_senate_date: "2026-11-19" });
  assert.equal(weekEvent(b, [vote("h", b, "2026-11-16", PASS)], MON).tier, "second");
});

test("ties: more roll calls that week, then type order, then lower number", () => {
  const a = bill(900, { passed_house_date: "2026-04-01", passed_senate_date: "2026-11-19" });
  const z = bill(20, { passed_house_date: "2026-04-01", passed_senate_date: "2026-11-19" });
  const s = bill(5, { passed_senate_date: "2026-04-01", passed_house_date: "2026-11-19" }, "s");
  const votes = [
    vote("a1", a, "2026-04-01", PASS), vote("z1", z, "2026-04-01", PASS), vote("s1", s, "2026-04-01", "On Passage of the Bill", { chamber: "senate" }),
    // H.R. 900 had a cloture vote and its passage vote this week.
    vote("a2", a, "2026-11-18", "On the Cloture Motion", { chamber: "senate", result: "Cloture Motion Agreed to" }),
    vote("a3", a, "2026-11-19", "On Passage of the Bill", { chamber: "senate", result: "Bill Passed" }),
  ];
  const ranked = rankWeek([s, z, a], votes, MON);
  assert.deepEqual(ranked.map((c) => `${c.bill.bill_type}${c.bill.number}:${c.rollCalls}`), ["hr900:2", "hr20:0", "s5:0"]);
  // The vote the story asks about: the latest passage roll call by the week's end.
  assert.equal(ranked[0].vote_id, "a3");
});

test("weekly picks: a week with nothing eligible has no pick; the current pick is the newest that has one", () => {
  const b = bill(2347, { passed_house_date: "2026-04-27", passed_senate_date: "2026-11-19" });
  const law = bill(4930, { passed_house_date: "2026-04-27", passed_senate_date: "2026-11-10", became_law_date: "2026-11-23" });
  const votes = [vote("s1", b, "2026-11-19", "On Passage of the Bill", { chamber: "senate", result: "Bill Passed" })];
  const picks = weeklyPicks([b, law], votes, { from: "2026-11-14", to: "2026-11-21" });
  assert.deepEqual(picks.map((p) => [p.week, p.pick?.bill.number ?? null]), [["2026-11-21", null], ["2026-11-14", 2347]]);
  assert.equal(currentPick(picks).week, "2026-11-14");
  assert.equal(currentPick([{ week: "2026-11-21", pick: null }]), null);
});

test("the same rows always give the same pick, whatever order they arrive in", () => {
  const bills = [1, 2, 3, 4].map((n) => bill(n, { passed_house_date: "2026-11-18" }));
  const votes = bills.map((b) => vote(`v${b.number}`, b, "2026-11-18", PASS));
  const one = rankWeek(bills, votes, MON).map((c) => c.bill.number);
  const two = rankWeek([...bills].reverse(), [...votes].reverse(), MON).map((c) => c.bill.number);
  assert.deepEqual(one, two);
  assert.deepEqual(one, [1, 2, 3, 4]);
});

test("a bill already picked is skipped; the next one that week is picked, or none", () => {
  // H.R. 1 passes its second chamber in week 1 and becomes law in week 2; H.R. 50 passes the House in week 2.
  const a = bill(1, { passed_house_date: "2026-04-01", passed_senate_date: "2026-11-18", became_law_date: "2026-11-25" });
  const z = bill(50, { passed_house_date: "2026-11-24" });
  const votes = [vote("a1", a, "2026-04-01", PASS), vote("z1", z, "2026-11-24", PASS)];
  const picks = weeklyPicks([a, z], votes, { from: "2026-11-14", to: "2026-11-21" });
  // Week 2 ranks H.R. 1 first (became law) but it was week 1's pick, so H.R. 50 is picked.
  assert.deepEqual(picks.map((p) => [p.week, p.pick?.bill.number ?? null, p.candidates]), [["2026-11-21", 50, 2], ["2026-11-14", 1, 1]]);
  // Without another eligible bill, week 2 has no pick.
  const alone = weeklyPicks([a], votes, { from: "2026-11-14", to: "2026-11-21" });
  assert.deepEqual(alone.map((p) => p.pick?.bill.number ?? null), [null, 1]);
  // The skip only looks back: computed from week 2 alone, H.R. 1 would be picked, which is why
  // the site always works the picks out from the first week of coverage.
  assert.equal(weeklyPicks([a, z], votes, { from: "2026-11-21", to: "2026-11-21" })[0].pick.bill.number, 1);
});
