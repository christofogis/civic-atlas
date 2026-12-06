import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupsOf, aaporListOverdue, windowStart, isCurrent, latestPerPollster, currentByOfficial, staleResults, validate, parseGallupDates, pollsterNamer } from "../lib/polls.js";

const data = JSON.parse(readFileSync(new URL("../public/data/polls.json", import.meta.url), "utf8"));
const r = (over) => ({
  official: "S000001", pollster: "gallup", question: "Do you approve or disapprove of the way X is handling their job?",
  fieldwork_start: "2026-03-01", fieldwork_end: "2026-03-10",
  groups: [{ population: "registered voters", sample_size: 800, margin: 3.5, approve: 44, disapprove: 41 }], url: "https://example.org/release", retrieved: "2026-12-01", ...over,
});
const base = { pollsters: [
  { id: "gallup", name: "Gallup", basis: "gallup", methods_url: "https://example.org/m" },
  { id: "pew", name: "Pew Research Center", basis: "pew", methods_url: "https://example.org/m" },
] };

test("the 12-month window starts on the same day a year earlier", () => {
  assert.equal(windowStart("2026-12-01"), "2025-12-01");
  assert.equal(windowStart("2027-01-15"), "2026-01-15");
  assert.equal(windowStart("2028-02-29"), "2027-02-28");
});

test("a result is shown through the day 12 months after its fieldwork ended, then drops off", () => {
  const x = r({ fieldwork_end: "2025-12-01" });
  assert.equal(isCurrent(x, "2026-12-01"), true);
  assert.equal(isCurrent(x, "2026-12-02"), false);
  assert.equal(isCurrent(r({ fieldwork_end: "2027-01-01" }), "2026-12-01"), false); // not yet ended
});

test("latest result per pollster, ordered by pollster name, never by number", () => {
  const rows = [
    r({ pollster: "pew", fieldwork_end: "2026-06-01", approve: 60 }),
    r({ pollster: "gallup", fieldwork_end: "2026-05-01", approve: 20 }),
    r({ pollster: "gallup", fieldwork_end: "2026-09-01", approve: 30 }),
    r({ pollster: "gallup", fieldwork_end: "2025-01-01", approve: 90 }), // stale
    r({ official: "S000002", pollster: "pew", fieldwork_end: "2026-10-01" }),
  ];
  const shown = latestPerPollster(rows, "S000001", "2026-12-01", pollsterNamer(base));
  assert.deepEqual(shown.map((x) => [x.pollster, x.fieldwork_end]), [["gallup", "2026-09-01"], ["pew", "2026-06-01"]]);
  // Once Pew's result is older than 12 months, only Gallup's is shown.
  assert.deepEqual(latestPerPollster(rows, "S000001", "2027-07-01", pollsterNamer(base)).map((x) => x.pollster), ["gallup"]);
  assert.deepEqual(latestPerPollster(rows, "S000001", "2027-12-01"), []);
});

test("officials with no current result aren't listed; stale results are reported", () => {
  const d = { ...base, results: [r({ fieldwork_end: "2024-01-01" }), r({ official: "congress", fieldwork_end: "2026-10-19" })] };
  assert.deepEqual([...currentByOfficial(d, "2026-12-01").keys()], ["congress"]);
  assert.deepEqual(staleResults(d, "2026-12-01").map((x) => x.fieldwork_end), ["2024-01-01"]);
});

test("shape checks catch missing details and unknown pollsters", () => {
  assert.deepEqual(validate({ ...base, results: [r({})] }), []);
  const bad = validate({ ...base, results: [
    r({ groups: [{ population: "registered voters", sample_size: 800, margin: 99, approve: 44, disapprove: 41 }] }), r({ groups: [{ population: "voters", approve: 44, disapprove: 41 }], fieldwork_end: "2026-03-11" }), r({ pollster: "someone", fieldwork_end: "2026-03-12" }),
    r({ official: "Senator Smith", fieldwork_end: "2026-03-13" }), r({ url: "http://example.org", fieldwork_end: "2026-03-14" }),
  ] });
  for (const needle of ["margin", "population", "qualifying list", "official must be", "url"]) assert.ok(bad.some((e) => e.includes(needle)), needle);
  assert.ok(validate({ pollsters: [{ id: "x", name: "X", basis: "aapor-ti", methods_url: "https://example.org" }], results: [] })[0].includes("checked"));
});

test("the AAPOR list: pollsters must be on it, and the check goes overdue after about 6 months", () => {
  const ti = { list_url: "https://example.org/ti", checked: "2026-12-04", members: [{ name: "Marist Poll", joined: "2015-01-01", charter: false }] };
  const ok = { pollsters: [{ id: "marist", name: "Marist Poll", basis: "aapor-ti", aapor_listed_as: "Marist Poll", aapor_checked: "2026-12-04", methods_url: "https://example.org/m" }], aapor_ti: ti, results: [] };
  assert.deepEqual(validate(ok), []);
  const off = validate({ ...ok, pollsters: [{ ...ok.pollsters[0], aapor_listed_as: "Not On It" }] });
  assert.ok(off.some((e) => e.includes("recorded AAPOR list")));
  assert.ok(validate({ ...ok, pollsters: [{ ...ok.pollsters[0], aapor_checked: "2026-01-01" }] }).some((e) => e.includes("aapor_checked")));
  assert.equal(aaporListOverdue(ok, "2027-06-04"), false);
  assert.equal(aaporListOverdue(ok, "2027-06-05"), true);
  assert.equal(aaporListOverdue({ pollsters: [] }, "2026-12-04"), true);
});

test("the recorded AAPOR list is complete, dated and names every aapor-ti pollster", () => {
  const ti = data.aapor_ti;
  assert.equal(ti.checked, "2026-12-04");
  assert.ok(ti.members.length > 80);
  for (const n of ["Gallup Organization", "Pew Research Center", "Marist Poll", "Quinnipiac University"]) assert.ok(ti.members.some((m) => m.name === n), n);
  for (const p of data.pollsters.filter((x) => x.basis === "aapor-ti")) assert.equal(p.aapor_checked, ti.checked);
});

test("margin, sample and question may be absent (not stated); every group is kept", () => {
  const g = (population, extra) => ({ population, approve: 40, disapprove: 59, ...extra });
  const ok = validate({ ...base, results: [r({ question: null, groups: [g("registered voters", { sample_size: 1289, margin: 3.7 }), g("likely voters", { sample_size: null, margin: 3.8 }), g("adults", { margin: null })] }),
    r({ fieldwork_end: "2026-03-11", groups: [g("likely voters", { sample_size: 1000, margin: 3, margin_note: "credibility interval" })] })] });
  assert.deepEqual(ok, []);
  assert.ok(validate({ ...base, results: [r({ groups: [] })] }).some((e) => e.includes("groups")));
  assert.ok(validate({ ...base, results: [r({ groups: [g("adults"), g("adults")] })] }).some((e) => e.includes("twice")));
  assert.deepEqual(groupsOf({ groups: [g("likely voters"), g("adults"), g("registered voters")] }).map((x) => x.population), ["adults", "registered voters", "likely voters"]);
});

test("Gallup's printed dates become ISO ranges", () => {
  assert.deepEqual(parseGallupDates("2026 Oct 1-19"), { start: "2026-10-01", end: "2026-10-19" });
  assert.deepEqual(parseGallupDates("2022 Nov 9-Dec 2"), { start: "2022-11-09", end: "2022-12-02" });
  assert.deepEqual(parseGallupDates("1992 Mar 3 ^"), { start: "1992-03-03", end: "1992-03-03" });
  assert.deepEqual(parseGallupDates("2009 July 10-12"), { start: "2009-07-10", end: "2009-07-12" });
  assert.deepEqual(parseGallupDates("1994 Dec 28-Jan 2"), { start: "1994-12-28", end: "1995-01-02" });
  assert.equal(parseGallupDates("sometime"), null);
});

test("polls.json passes its shape checks", () => {
  assert.deepEqual(validate(data), []);
  // Only pollsters the rule names, or AAPOR members checked on a date.
  for (const p of data.pollsters) assert.ok(p.basis !== "aapor-ti" || data.aapor_ti?.checked, `${p.id} needs the AAPOR list checked`);
  const s = data.series["congress-gallup"];
  assert.equal(s.points[0].start.slice(0, 4), "1974");
  for (const p of s.points) assert.ok(p.approve + p.disapprove + p.no_opinion >= 97 && p.approve + p.disapprove + p.no_opinion <= 103, p.label);
  // The trend's latest reading and Gallup's latest Congress result agree.
  const g = data.results.find((x) => x.official === "congress" && x.pollster === "gallup");
  if (g && s.points.at(-1).end === g.fieldwork_end) assert.deepEqual([s.points.at(-1).approve, s.points.at(-1).disapprove], [g.groups[0].approve, g.groups[0].disapprove]);
});
