import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHearingParams, likePattern, etMidnight, nextDay, committeeFamily } from "../lib/hearingSearch.js";

const p = (s) => parseHearingParams(new URLSearchParams(s));

test("filters are read and checked", () => {
  assert.deepEqual(p("committee=HSHM&chamber=house&witness=%20NVIDIA%20&from=2026-02-01&page=3&type=markup&congress=119"),
    { committee: "HSHM", member: "", chamber: "house", congress: 119, type: "markup", from: "2026-02-01", to: "", witness: "NVIDIA", page: 3 });
  const bad = p("committee=drop;table&member=x&chamber=joint&from=2026-13-45&page=-2&type=party&congress=9");
  assert.equal(bad.committee, "");
  assert.equal(bad.member, "");
  assert.equal(bad.chamber, "");
  assert.equal(bad.from, "");
  assert.equal(bad.page, 1);
  assert.equal(bad.type, "");
  assert.equal(bad.congress, 0);
  assert.equal(p("committee=SSBK12").committee, "SSBK12");
  assert.equal(p("member=P000145").member, "P000145");
});

test("search text is matched literally", () => {
  assert.equal(likePattern(" 100%_off "), "%100\\%\\_off%");
  assert.equal(likePattern("NVIDIA"), "%NVIDIA%");
});

test("Eastern midnight, in and out of daylight time", () => {
  assert.equal(etMidnight("2026-01-15").toISOString(), "2026-01-15T05:00:00.000Z");
  assert.equal(etMidnight("2026-07-15").toISOString(), "2026-07-15T04:00:00.000Z");
  assert.equal(etMidnight("2026-03-08").toISOString(), "2026-03-08T05:00:00.000Z");   // the day clocks change: midnight is still EST
  assert.equal(nextDay("2026-12-31"), "2027-01-01");
});

test("a full committee includes its subcommittees", () => {
  const all = ["HSHM", "HSHM09", "HSHM10", "HSAP", "HSAP15"];
  assert.deepEqual(committeeFamily("HSHM", all), ["HSHM", "HSHM09", "HSHM10"]);
  assert.deepEqual(committeeFamily("HSHM09", all), ["HSHM09"]);
});
