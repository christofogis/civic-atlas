import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { buildSeats, leaving, movedFrom, tally, majority, byState, NON_VOTING } from "../lib/newCongress.js";

const doc = JSON.parse(readFileSync(new URL("../public/data/new-congress-120.json", import.meta.url), "utf8"));

test("the lists the page is built from read correctly", () => {
  const r = spawnSync("python3", ["-B", "test/new_congress_test.py"], { encoding: "utf8" });
  assert.equal(r.status, 0, (r.stdout || "") + (r.stderr || "") + (r.error ? String(r.error) : ""));
});

test("435 House seats and 100 Senate seats, each once, matching the Clerk's printed totals", () => {
  const states = doc.house.seats.filter((s) => !NON_VOTING.has(s.state));
  assert.equal(states.length, 435);
  assert.equal(new Set(states.map((s) => `${s.state}${s.district}`)).size, 435);
  assert.equal(doc.senate.seats.length, 100);
  assert.equal(new Set(doc.senate.seats.map((s) => `${s.state}${s.class}`)).size, 100);
  const t = tally(doc.house.seats), n = Object.fromEntries(t.parties);
  assert.equal(t.total, 435);
  assert.deepEqual([n.Democrat, n.Republican, t.open], [doc.house.printed.Democrats, doc.house.printed.Republicans, doc.house.printed.vacancies]);
  assert.equal(tally(doc.senate.seats).total, 100);
});

test("every Senate seat says where its name comes from, and a seat without a source has no name", () => {
  for (const s of doc.senate.seats) {
    if (s.how === "unconfirmed") { assert.equal(s.name, null); assert.match(s.url, /^https:/); continue; }
    assert.ok(s.name && s.party, s.state);
    if (s.how === "elected" && s.source === "state") { assert.match(s.url, /^https:/); assert.ok(s.votes > 0); }
  }
});

test("arriving minus leaving equals the change in filled seats; an unconfirmed seat's holder isn't leaving", () => {
  const seats = buildSeats(doc);
  for (const ch of ["house", "senate"]) {
    const filled = (l) => l.filter((x) => x.name).length;
    const out = leaving(doc, seats, ch), unconfirmed = seats[ch].filter((s) => s.how === "unconfirmed").length;
    assert.equal(seats[ch].filter((s) => s.status === "arriving").length - out.length, filled(seats[ch]) - filled(doc.previous[ch]) + unconfirmed, ch);
  }
  for (const s of seats.senate.filter((x) => x.how === "unconfirmed")) assert.ok(!leaving(doc, seats, "senate").some((p) => p.state === s.state && p.class === s.class));
  assert.ok(leaving(doc, seats, "house").some((p) => p.to?.chamber === "senate"));
  assert.equal(byState(seats).length, 56);
  assert.equal(byState(seats).reduce((a, x) => a + x.seats, 0), 541);
});

// After January 3: rows as seat_holders returns them.
const row = (s, ch, x = {}) => ({ chamber: ch, state: s.state, district: s.district ?? null, senate_class: s.class ?? null, bioguide_id: s.id ?? `N-${s.state}`, name: s.name ?? "New Person",
  party: s.party ?? "Republican", start_date: "2027-01-03", end_date: "2029-01-03", seat_status: "serving", ...x });

test("after the new terms begin, the member data replaces the list seat by seat", () => {
  const alaska = doc.house.seats[0];
  const some = buildSeats(doc, [row(alaska, "house", { bioguide_id: "Z000001", name: "Someone Else", party: "Independent" })]);
  assert.equal(some.house[0].name, "Someone Else");
  assert.equal(some.house[0].status, "arriving");
  assert.equal(tally(some.house).total, 435);
  // An old House term, or a seat still being updated, changes nothing.
  const old = buildSeats(doc, [row(alaska, "house", { start_date: "2025-01-03", end_date: "2027-01-03", name: "Old" }), row(alaska, "house", { seat_status: "pending_update", name: "Old" })]);
  assert.equal(old.house[0].name, alaska.name);
});

test("once a chamber's new terms are in, a seat without one is open, and an unconfirmed seat gets its holder", () => {
  const live = [...doc.house.seats.slice(1).map((s) => row(s, "house")), ...doc.senate.seats.map((s) => row(s, "senate", { end_date: "2033-01-03" }))];
  const seats = buildSeats(doc, live);
  assert.equal(seats.house[0].how, "vacant");
  assert.equal(tally(seats.house).open, doc.house.printed.vacancies + 1);
  assert.equal(tally(seats.house).total, 435);
  assert.equal(tally(seats.senate).open, 0);
});

test("majority and district moves", () => {
  assert.deepEqual(majority({ parties: [["A", 217], ["B", 218]] }, "house"), { party: "B", seats: 218, over: 0 });
  assert.equal(majority({ parties: [["A", 50], ["B", 50]] }, "senate"), null);
  const seats = buildSeats(doc);
  const moved = seats.house.filter((s) => movedFrom(doc, s) != null);
  for (const s of moved) assert.notEqual(Number(movedFrom(doc, s)), Number(s.district));
});
