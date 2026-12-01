import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { feature } from "topojson-client";
import { build, holes } from "../scripts/maps/tiles.mjs";
import { readMapParams, writeMapParams, densityClass, densityLabels, inkOn, DENSITY_BREAKS } from "../src/lib/mapShade.js";
import { densities } from "../scripts/maps/density.mjs";

const layout = JSON.parse(readFileSync("public/maps/tiles.json", "utf8"));
// House seats per state from the 2020 Census apportionment (in effect for the 118th through 122nd Congresses).
const SEATS = {
  AL: 7, AK: 1, AZ: 9, AR: 4, CA: 52, CO: 8, CT: 5, DE: 1, FL: 28, GA: 14, HI: 2, ID: 2, IL: 17, IN: 9, IA: 4, KS: 4, KY: 6,
  LA: 6, ME: 2, MD: 8, MA: 9, MI: 13, MN: 8, MS: 4, MO: 8, MT: 2, NE: 3, NV: 4, NH: 2, NJ: 12, NM: 3, NY: 26, NC: 14, ND: 1,
  OH: 15, OK: 5, OR: 6, PA: 17, RI: 2, SC: 7, SD: 1, TN: 9, TX: 38, UT: 4, VT: 1, VA: 11, WA: 10, WV: 2, WI: 8, WY: 1,
};
const neighbors = (c, r) => (r & 1
  ? [[c + 1, r], [c - 1, r], [c, r - 1], [c + 1, r - 1], [c, r + 1], [c + 1, r + 1]]
  : [[c + 1, r], [c - 1, r], [c - 1, r - 1], [c, r - 1], [c - 1, r + 1], [c, r + 1]]);

for (const n of ["119", "120"]) {
  const { tiles, delegates } = layout.congresses[n];
  const topo = JSON.parse(readFileSync(`public/maps/cd${n}/us.json`, "utf8"));
  const districts = feature(topo, Object.values(topo.objects)[0]).features.map((f) => `${f.properties.st}-${f.properties.cd}`);

  test(`${n}th: every district has exactly one tile`, () => {
    const keys = [...tiles, ...delegates].map((t) => `${t.st}-${t.cd}`);
    assert.equal(new Set(keys).size, keys.length, "a district appears twice");
    assert.deepEqual([...keys].sort(), [...districts].sort());
    assert.equal(tiles.length, 435);
  });

  test(`${n}th: no two tiles share a cell`, () => {
    const cells = [...tiles, ...delegates].map((t) => `${t.col},${t.row}`);
    assert.equal(new Set(cells).size, cells.length);
    for (const t of tiles) assert.ok(t.col >= 0 && t.col < layout.cols && t.row >= 0 && t.row < layout.rows, `${t.st}-${t.cd} outside the grid`);
    for (const d of delegates) assert.equal(d.row, layout.delegateRow);
  });

  test(`${n}th: each state's tile count equals its House seats`, () => {
    const count = {};
    for (const t of tiles) count[t.st] = (count[t.st] ?? 0) + 1;
    assert.deepEqual(count, SEATS);
    assert.equal(Object.values(SEATS).reduce((a, b) => a + b, 0), 435);
  });

  test(`${n}th: each state's tiles form one connected block`, () => {
    const by = {};
    for (const t of tiles) (by[t.st] ??= new Set()).add(`${t.col},${t.row}`);
    for (const [st, cells] of Object.entries(by)) {
      const start = [...cells][0], seen = new Set([start]), queue = [start];
      while (queue.length) {
        const [c, r] = queue.pop().split(",").map(Number);
        for (const [a, b] of neighbors(c, r)) { const k = `${a},${b}`; if (cells.has(k) && !seen.has(k)) { seen.add(k); queue.push(k); } }
      }
      assert.equal(seen.size, cells.size, `${st} is split`);
    }
  });
}

for (const n of ["119", "120"]) {
  const mainland = layout.congresses[n].tiles.filter((t) => t.st !== "AK" && t.st !== "HI");
  const cells = new Set(mainland.map((t) => `${t.col},${t.row}`));

  test(`${n}th: the mainland is one connected block`, () => {
    const start = [...cells][0], seen = new Set([start]), queue = [start];
    while (queue.length) {
      const [c, r] = queue.pop().split(",").map(Number);
      for (const [a, b] of neighbors(c, r)) { const k = `${a},${b}`; if (cells.has(k) && !seen.has(k)) { seen.add(k); queue.push(k); } }
    }
    assert.equal(seen.size, cells.size);
  });

  test(`${n}th: no empty cells enclosed by the mainland`, () => {
    assert.deepEqual(holes(cells), []);
  });

  test(`${n}th: the mainland's bounding box is between 1.3 and 2 times as wide as tall`, () => {
    const xs = mainland.map((t) => Math.sqrt(3) * (t.col + 0.5 * (t.row & 1))), ys = mainland.map((t) => 1.5 * t.row);
    const w = Math.max(...xs) - Math.min(...xs) + Math.sqrt(3), h = Math.max(...ys) - Math.min(...ys) + 2;
    assert.ok(w / h >= 1.3 && w / h <= 2, `aspect ${w / h}`);
  });

  test(`${n}th: Alaska and Hawaii are compact blocks apart from the mainland`, () => {
    for (const st of ["AK", "HI"]) {
      const own = layout.congresses[n].tiles.filter((t) => t.st === st);
      for (const t of own) for (const [a, b] of neighbors(t.col, t.row)) assert.ok(!cells.has(`${a},${b}`), `${st} touches the mainland`);
    }
  });
}

test("holes() finds an enclosed empty cell", () => {
  const ring = new Set(neighbors(5, 5).map(([a, b]) => `${a},${b}`));
  assert.deepEqual(holes(ring), [[5, 5]]);
  ring.add("5,5");
  assert.deepEqual(holes(ring), []);
});

test("states whose lines didn't change keep the same tiles in both Congresses", () => {
  const meta = JSON.parse(readFileSync("public/maps/meta.json", "utf8"));
  const at = (n) => new Map(layout.congresses[n].tiles.map((t) => [`${t.st}-${t.cd}`, `${t.col},${t.row}`]));
  const a = at("119"), b = at("120");
  for (const [k, v] of a) if (!meta.changed120.includes(k.split("-")[0])) assert.equal(b.get(k), v, k);
});

test("the committed layout matches what the script builds", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(build())), layout);
});

test("map options read from and write to the URL", () => {
  const p = (s) => new URLSearchParams(s);
  assert.deepEqual(readMapParams(p("")), { view: "geo", shade: "none" });
  assert.deepEqual(readMapParams(p("view=equal&shade=density")), { view: "equal", shade: "density" });
  assert.deepEqual(readMapParams(p("color=party")), { view: "geo", shade: "party" });
  assert.deepEqual(readMapParams(p("view=x&shade=y")), { view: "geo", shade: "none" });
  assert.equal(writeMapParams(p("state=CA&color=party"), { view: "geo", shade: "none" }).toString(), "state=CA");
  assert.equal(writeMapParams(p("state=CA"), { view: "equal", shade: "party" }).toString(), "state=CA&view=equal&shade=party");
});

test("density steps are log-spaced and labeled", () => {
  assert.equal(densityClass(1.3), 0);
  assert.equal(densityClass(10), 1);
  assert.equal(densityClass(4999), 4);
  assert.equal(densityClass(53000), 5);
  assert.equal(densityClass(undefined), null);
  for (let i = 1; i < DENSITY_BREAKS.length; i++) assert.ok(DENSITY_BREAKS[i] / DENSITY_BREAKS[i - 1] >= 4 && DENSITY_BREAKS[i] / DENSITY_BREAKS[i - 1] <= 5);
  assert.deepEqual(densityLabels(), ["Under 10", "10–50", "50–200", "200–1,000", "1,000–5,000", "5,000 or more"]);
  assert.equal(inkOn("#0b4d37"), "#ffffff");
  assert.equal(inkOn("#bfe5d4"), "#18212b");
});

test("density divides population by land area", () => {
  const d = densities({ "AK-0": 571000, "NY-13": 10 }, (k) => (k === "AK-0" ? { population: 733000 } : { population: 760000, basis: "state_average" }));
  assert.equal(d["AK-0"].per_sq_mi, 1.3);
  assert.equal(d["NY-13"].per_sq_mi, 76000);
  assert.equal(d["NY-13"].basis, "state_average");
});
