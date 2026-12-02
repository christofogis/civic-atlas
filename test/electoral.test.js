import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildTiles, buildGeo, CALLOUTS } from "../scripts/maps/electoral.mjs";
import { holes, neighbors } from "../scripts/maps/tiles.mjs";
import { readParams, writeParams, nationalAverage, electoralRows, ratioText, sortRows, peopleClass, peopleLabels, PEOPLE_BREAKS, marginStep, marginText, marginLabels, resultClass, dotRadius, sizedYears, districtTiles } from "../src/lib/electoral.js";

const data = JSON.parse(readFileSync("public/data/electoral.json", "utf8"));
const tiles = JSON.parse(readFileSync("public/maps/electoral-tiles.json", "utf8"));
const geo = JSON.parse(readFileSync("public/maps/electoral-geo.json", "utf8"));
const EV = Object.fromEntries(data.states.map((s) => [s.st, s.electoral_votes]));
// House seats from the 2020 Census apportionment (as in test/tiles.test.js), checked independently of the file.
const SEATS = {
  AL: 7, AK: 1, AZ: 9, AR: 4, CA: 52, CO: 8, CT: 5, DE: 1, FL: 28, GA: 14, HI: 2, ID: 2, IL: 17, IN: 9, IA: 4, KS: 4, KY: 6,
  LA: 6, ME: 2, MD: 8, MA: 9, MI: 13, MN: 8, MS: 4, MO: 8, MT: 2, NE: 3, NV: 4, NH: 2, NJ: 12, NM: 3, NY: 26, NC: 14, ND: 1,
  OH: 15, OK: 5, OR: 6, PA: 17, RI: 2, SC: 7, SD: 1, TN: 9, TX: 38, UT: 4, VT: 1, VA: 11, WA: 10, WV: 2, WI: 8, WY: 1,
};

test("electoral votes: 50 states and DC, 538 in all, 270 to win", () => {
  assert.equal(data.states.length, 51);
  assert.equal(new Set(data.states.map((s) => s.st)).size, 51);
  assert.equal(Object.values(EV).reduce((a, b) => a + b, 0), 538);
  assert.equal(data.total, 538);
  assert.equal(data.majority, Math.floor(538 / 2) + 1);
  assert.deepEqual(data.elections, [2024, 2028]);
  assert.deepEqual(data.next_change, { census: 2030, first_election: 2032 });
});

test("each state's electoral votes are its House seats plus two; DC has 3", () => {
  for (const s of data.states) {
    if (s.st === "DC") { assert.equal(s.electoral_votes, 3); assert.equal(s.house_seats, null); continue; }
    assert.equal(s.house_seats, SEATS[s.st], s.st);
    assert.equal(s.electoral_votes, SEATS[s.st] + 2, s.st);
  }
  assert.equal(EV.CA, 54); assert.equal(EV.TX, 40); assert.equal(EV.WY, 3);
});

test("populations match the Census Bureau's 2020 tables", () => {
  const states = data.states.filter((s) => s.st !== "DC");
  assert.ok(states.every((s) => s.population_basis === "apportionment"));
  assert.equal(states.reduce((a, s) => a + s.population, 0), 331108434);   // Table 1 total apportionment population
  const dc = data.states.find((s) => s.st === "DC");
  assert.equal(dc.population_basis, "resident");
  assert.equal(dc.population, 689545);                                     // Table 2, District of Columbia
  for (const k of ["electoral_votes", "apportionment_population", "resident_population"]) assert.match(data.sources[k].url, /^https:\/\/(www\.archives\.gov|www2\.census\.gov)\//);
  assert.match(data.retrieved, /^\d{4}-\d{2}-\d{2}$/);
});

test("people per electoral vote and the national average", () => {
  const avg = nationalAverage(data.states);
  assert.equal(avg, 331797979 / 538);
  const rows = electoralRows(data.states);
  const by = Object.fromEntries(rows.map((r) => [r.st, r]));
  assert.equal(Math.round(by.WY.perVote), 192573);   // 577,719 / 3
  assert.equal(Math.round(by.CA.perVote), 732903);   // 39,576,757 / 54
  assert.equal(ratioText(by.WY.ratio), "0.31");
  assert.equal(ratioText(by.CA.ratio), "1.19");
  // Weighted by electoral votes, the ratios average exactly 1.
  assert.ok(Math.abs(rows.reduce((a, r) => a + r.ratio * r.electoral_votes, 0) / 538 - 1) < 1e-12);
  // Ranks: 1 = fewest people per electoral vote, each rank used once here (no ties in these figures).
  assert.deepEqual(rows.map((r) => r.rank).sort((a, b) => a - b), Array.from({ length: 51 }, (_, i) => i + 1));
  assert.equal(by.WY.rank, 1);
  assert.equal(by.CA.rank, 51);
});

test("equal figures share a rank", () => {
  const rows = electoralRows([
    { st: "A", name: "A", population: 300, electoral_votes: 3 },
    { st: "B", name: "B", population: 600, electoral_votes: 6 },
    { st: "C", name: "C", population: 900, electoral_votes: 3 },
  ]);
  assert.deepEqual(rows.map((r) => r.rank), [1, 1, 3]);
  assert.equal(nationalAverage(rows), 1800 / 12);
});

test("table sorting: alphabetical by default, numbers with names breaking ties", () => {
  const rows = electoralRows(data.states);
  assert.deepEqual(sortRows(rows).slice(0, 3).map((r) => r.st), ["AL", "AK", "AZ"]);
  assert.deepEqual(sortRows(rows, "perVote", "desc").slice(0, 2).map((r) => r.st), ["CA", "TX"]);
  assert.deepEqual(sortRows(rows, "rank", "asc").slice(0, 2).map((r) => r.st), ["WY", "VT"]);
  const threes = sortRows(rows, "electoral_votes", "asc").filter((r) => r.electoral_votes === 3).map((r) => r.name);
  assert.deepEqual(threes, [...threes].sort((a, b) => a.localeCompare(b)));
  assert.deepEqual(sortRows(rows, "bogus").map((r) => r.st), sortRows(rows).map((r) => r.st));
});

test("shading steps and legend", () => {
  assert.equal(peopleClass(192573), 0);
  assert.equal(peopleClass(300000), 1);
  assert.equal(peopleClass(732903), 5);
  assert.equal(peopleClass(undefined), null);
  assert.equal(PEOPLE_BREAKS.length, 5);
  assert.deepEqual(peopleLabels(), ["Under 300,000", "300,000–400,000", "400,000–500,000", "500,000–600,000", "600,000–700,000", "700,000 or more"]);
  // Every state falls in a step, and more than one step is used.
  const used = new Set(electoralRows(data.states).map((r) => peopleClass(r.perVote)));
  assert.ok(used.size >= 4);
});

test("view and shading read from and write to the URL", () => {
  const p = (s) => new URLSearchParams(s);
  const d = { view: "geo", shade: "none", year: 2024, dots: "none", margin: false };
  assert.deepEqual(readParams(p("")), d);
  assert.deepEqual(readParams(p("view=sized&shade=people")), { ...d, view: "sized", shade: "people" });
  assert.deepEqual(readParams(p("view=x&shade=party&year=1999&dots=party")), d);
  assert.deepEqual(readParams(p("shade=results&year=2020&dots=winner&margin=1")), { ...d, shade: "results", year: 2020, dots: "winner", margin: true });
  assert.equal(writeParams(p("state=CA"), d).toString(), "state=CA");
  assert.equal(writeParams(p(""), { ...d, view: "sized", shade: "people" }).toString(), "view=sized&shade=people");
  assert.equal(writeParams(p(""), { ...d, shade: "results", year: 2016, dots: "winner", margin: true }).toString(), "shade=results&year=2016&dots=winner&margin=1");
});

// Sized map: one hexagon per electoral vote.
const cellsOf = (list) => new Set(list.map((t) => `${t.col},${t.row}`));
const connected = (cells) => {
  const start = [...cells][0], seen = new Set([start]), queue = [start];
  while (queue.length) {
    const [c, r] = queue.pop().split(",").map(Number);
    for (const [a, b] of neighbors(c, r)) { const k = `${a},${b}`; if (cells.has(k) && !seen.has(k)) { seen.add(k); queue.push(k); } }
  }
  return seen.size === cells.size;
};

test("sized map: 538 tiles, each state's count equals its electoral votes", () => {
  assert.equal(tiles.tiles.length, 538);
  const count = {};
  for (const t of tiles.tiles) count[t.st] = (count[t.st] ?? 0) + 1;
  assert.deepEqual(count, EV);
});

test("sized map: no two tiles share a cell, all inside the grid", () => {
  assert.equal(cellsOf(tiles.tiles).size, 538);
  for (const t of tiles.tiles) assert.ok(t.col >= 0 && t.col < tiles.cols && t.row >= 0 && t.row < tiles.rows, t.st);
});

test("sized map: each state is one connected block, and its label sits on its own tile", () => {
  for (const st of Object.keys(EV)) {
    const own = tiles.tiles.filter((t) => t.st === st);
    assert.ok(connected(cellsOf(own)), `${st} is split`);
    const [c, r] = tiles.labels[st];
    assert.ok(own.some((t) => t.col === c && t.row === r), `${st} label`);
  }
});

test("sized map: the mainland is one block with no holes; Alaska and Hawaii are apart", () => {
  const mainland = tiles.tiles.filter((t) => t.st !== "AK" && t.st !== "HI");
  const cells = cellsOf(mainland);
  assert.ok(connected(cells));
  assert.deepEqual(holes(cells), []);
  for (const st of ["AK", "HI"]) for (const t of tiles.tiles.filter((x) => x.st === st)) {
    for (const [a, b] of neighbors(t.col, t.row)) assert.ok(!cells.has(`${a},${b}`), `${st} touches the mainland`);
  }
  const xs = mainland.map((t) => Math.sqrt(3) * (t.col + 0.5 * (t.row & 1))), ys = mainland.map((t) => 1.5 * t.row);
  const w = Math.max(...xs) - Math.min(...xs) + Math.sqrt(3), h = Math.max(...ys) - Math.min(...ys) + 2;
  assert.ok(w / h >= 1.3 && w / h <= 2, `aspect ${w / h}`);
});

test("sized map: the committed layout matches what the script builds", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(buildTiles())), tiles);
});

test("geographic map: every state and DC has a shape and a label; small states have callouts", async () => {
  assert.deepEqual(Object.keys(geo.states).sort(), Object.keys(EV).sort());
  for (const [st, s] of Object.entries(geo.states)) {
    assert.match(s.d, /^M[\d.-]+,[\d.-]+/, st);
    assert.ok(s.label[0] > 0 && s.label[0] < geo.width && s.label[1] > 0 && s.label[1] < geo.height, `${st} label inside the drawing`);
    assert.equal(Boolean(s.callout), CALLOUTS.includes(st), st);
  }
  const ys = CALLOUTS.map((st) => geo.states[st].callout[1]);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 30, "callout labels need room for the phone-size text");
  assert.ok(Math.max(...ys) < geo.height);
  assert.deepEqual(JSON.parse(JSON.stringify(await buildGeo())), geo);
});

test("results shading: winner letter and margin steps", () => {
  assert.equal(marginStep(0.9), 0); assert.equal(marginStep(5), 1); assert.equal(marginStep(19.9), 2); assert.equal(marginStep(45), 3);
  assert.equal(marginText("R", 13.7), "R+14");
  assert.equal(marginText("D", 0.85), "D+0.8");
  assert.equal(resultClass("D", 3), "ec-d0");
  assert.equal(resultClass("R", 25), "ec-r3");
  assert.equal(resultClass("O", 25), "ec-o");
  assert.deepEqual(marginLabels(), ["Under 5 points", "5–10 points", "10–20 points", "20 or more points"]);
});

test("county dots: circle area, not radius, is in proportion to votes", () => {
  const a = dotRadius(100, 1000, 50), b = dotRadius(400, 1000, 50);
  assert.ok(Math.abs((b * b) / (a * a) - 4) < 1e-12);
  assert.equal(dotRadius(1000, 1000, 50), 50);
});

test("presidential results by state: official totals and Maine/Nebraska district electors", () => {
  const pres = JSON.parse(readFileSync("public/data/presidential/states.json", "utf8"));
  const evs = (y) => Object.values(pres.years[y].states).reduce((a, s) => a + Object.values(s.ev).reduce((p, q) => p + q, 0), 0);
  for (const y of ["2016", "2020", "2024"]) assert.equal(Object.keys(pres.years[y].states).length, 51, y);
  assert.equal(evs("2024"), 538);
  assert.equal(evs("2020"), 538);
  assert.equal(evs("2016"), 531);   // 7 electors voted for others in 2016 (FEC footnotes)
  // The Clerk's 2024 table total.
  assert.equal(Object.values(pres.years["2024"].states).reduce((a, s) => a + s.total, 0), 155409352);
  assert.equal(pres.years["2024"].source.publisher, "Clerk of the House");
  assert.deepEqual(pres.years["2024"].states.NE.ev, { R: 4, D: 1 });
  assert.deepEqual(pres.years["2024"].states.ME.ev, { R: 1, D: 3 });
  assert.deepEqual(pres.years["2020"].states.NE.ev, { D: 1, R: 4 });
  for (const y of Object.keys(pres.years)) for (const [st, s] of Object.entries(pres.years[y].states)) {
    assert.equal(s.R + s.D + s.other, s.total, `${y} ${st}`);
    assert.equal(s.winner, s.R > s.D ? "R" : "D");
    assert.equal(s.margin, Math.round(Math.abs(s.R - s.D) / s.total * 1000) / 10);
  }
});

test("the sized map offers only years whose electoral votes fit today's tiles", () => {
  const pres = JSON.parse(readFileSync("public/data/presidential/states.json", "utf8"));
  assert.deepEqual(sizedYears(pres, data.states), [2024]);
  assert.deepEqual(sizedYears(null, data.states), []);
});

test("Maine and Nebraska district electors go on the tiles nearest their districts", () => {
  const ne = tiles.tiles.filter((t) => t.st === "NE");
  const ds = [1, 2, 3].map((cd) => ({ cd, party: cd === 2 ? "D" : "R" }));
  const m = districtTiles("NE", ne, ds);
  assert.equal(m.size, 3);
  const at = Object.fromEntries([...m].map(([t, d]) => [d.cd, t]));
  assert.equal(at[2].col, Math.max(...ne.map((t) => t.col)));   // Omaha: easternmost
  assert.equal(at[3].col, Math.min(...ne.map((t) => t.col)));   // west
  assert.equal(new Set(Object.values(at)).size, 3);
  assert.equal(districtTiles("TX", ne, ds).size, 0);
  const me = tiles.tiles.filter((t) => t.st === "ME");
  const mm = Object.fromEntries([...districtTiles("ME", me, [{ cd: 1 }, { cd: 2 }])].map(([t, d]) => [d.cd, t]));
  assert.equal(mm[2].row, Math.min(...me.map((t) => t.row)));   // 2nd district: north
  assert.equal(mm[1].row, Math.max(...me.map((t) => t.row)));
});

test("Nebraska's 2024 district results add up to its statewide count", () => {
  const y = JSON.parse(readFileSync("public/data/presidential/states.json", "utf8")).years["2024"];
  const ds = y.districts.NE;
  assert.deepEqual(ds.map((d) => [d.cd, d.winner, d.margin]), [[1, "R", 13], [2, "D", 4.6], [3, "R", 53.6]]);
  assert.equal(ds.reduce((a, d) => a + d.R, 0), y.states.NE.R);
  assert.equal(ds.reduce((a, d) => a + d.D, 0), y.states.NE.D);
  assert.match(y.district_sources[0].url, /^https:\/\/sos\.nebraska\.gov\//);
  assert.equal(y.districts.ME, undefined);   // maine.gov refuses automated requests; statewide result shown
});
