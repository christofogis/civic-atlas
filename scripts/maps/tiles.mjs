// Equal-population tile layout for the map page: one same-size hexagon per House district,
// grouped into state blocks placed roughly where each state sits, so each tile stands for about the
// same number of people. Built from the committed boundary files in public/maps/ (no downloads):
//   node scripts/maps/tiles.mjs        writes public/maps/tiles.json
// Deterministic: the same inputs always give the same layout.
//
// Method
// 1. Seeds: a fixed, hand-made grid of each state's rough relative position (WA top left, ME top right,
//    TX bottom middle, FL bottom right; SEED below), scaled up onto a hexagon grid.
// 2. Shape: a smooth field, the sum over states of a bell curve around each seed (weighted gently by
//    seats); the country is the 432 cells (435 minus Alaska and Hawaii) where it is highest, so it is one
//    compact region with no gaps whose outline follows the seed grid. Any enclosed empty cell is swapped
//    in for the outermost cell.
// 3. States: cells are divided among states with exactly as many tiles as seats, minimizing total squared
//    distance to the seeds (an optimal assignment, Hungarian method); then seeds move partway toward their
//    blocks' centers and the division repeats, which rounds the blocks. Stray pieces are traded with
//    neighbors until every state is one connected block.
// 4. Alaska and Hawaii are compact blocks at the lower left, apart from the mainland.
// 5. Inside a state, districts are matched to tiles so that their order east-west and north-south
//    (by each district's centroid) follows the tiles' order, minimizing total distance.
// Non-voting delegates (DC and the territories) are not apportioned by population, so they are listed
// in a separate row under the grid.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { feature } from "topojson-client";

const OUT = "public/maps/tiles.json";
const DELEGATES = ["DC", "PR", "GU", "VI", "AS", "MP"];
const COS = Math.cos((38 * Math.PI) / 180);
// Rough relative positions (column, row; rows go down). Our own arrangement, not geography to scale.
export const SEED = {
  WA: [0, 0], MT: [2.1, 0], ND: [3.3, 0], MN: [4.3, 0.2], WI: [5.3, 0.5], MI: [6.4, 0.5], VT: [9.1, -0.2], NH: [9.7, 0], ME: [10.4, -0.6],
  OR: [0, 1.2], ID: [1.1, 0.8], WY: [2.1, 1.1], SD: [3.3, 1], IA: [4.4, 1.4], IL: [5.2, 1.9], IN: [6, 2], OH: [6.9, 1.8], PA: [7.9, 1.6], NY: [8.5, 0.6],
  MA: [9.8, 0.8], CT: [9.3, 1.4], RI: [10, 1.5], NJ: [8.8, 2.1],
  CA: [0.1, 2.9], NV: [1, 2], UT: [1.9, 2.1], CO: [2.9, 2.2], NE: [3.4, 1.8], KS: [3.6, 2.6], MO: [4.6, 2.6], KY: [6, 2.8], WV: [7, 2.3],
  VA: [7.9, 2.9], MD: [8.5, 2.4], DE: [9, 2.7],
  AZ: [1.3, 3.7], NM: [2.4, 3.6], OK: [3.6, 3.4], AR: [4.6, 3.5], TN: [5.8, 3.4], NC: [7.9, 3.4], SC: [7.8, 4.3],
  TX: [3.2, 4.7], LA: [4.6, 4.6], MS: [5.2, 4.3], AL: [5.9, 4.4], GA: [6.7, 4.5], FL: [7.5, 5.5],
};
const SPREAD = 4.3;   // hex units per seed-grid step
const XSTRETCH = 1.0;  // widens the seed grid; sets the overall aspect ratio (tests keep it between 1.3 and 2)
const LLOYD = 6;      // rounds of re-centering
const SIGMA = 0.9 * SPREAD;               // smoothing of the national outline
const WEIGHT = (n) => n ** 0.3;             // how much a state's seats bulge the outline

const readTopo = (path) => { const t = JSON.parse(readFileSync(path, "utf8")); return feature(t, Object.values(t.objects)[0]); };

// Area-weighted centroid of a (multi)polygon on the projection [lon * cos 38°, lat].
function centroid(geom) {
  let A = 0, X = 0, Y = 0;
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys) {
    poly.forEach((ring, k) => {
      for (let i = 0; i < ring.length - 1; i++) {
        let [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
        if (x0 > 0) x0 -= 360; if (x1 > 0) x1 -= 360;   // Aleutians past the date line
        x0 *= COS; x1 *= COS;
        const c = x0 * y1 - x1 * y0;
        A += c; X += (x0 + x1) * c; Y += (y0 + y1) * c;
      }
      void k;
    });
  }
  return [X / (3 * A), Y / (3 * A)];
}

// Pointy-top hexagons in "odd-r" offset coordinates: odd rows shift half a tile right.
export const key = (c, r) => `${c},${r}`;
export const center = (c, r) => [Math.sqrt(3) * (c + 0.5 * (r & 1)), 1.5 * r];
export const neighbors = (c, r) => (r & 1
  ? [[c + 1, r], [c - 1, r], [c, r - 1], [c + 1, r - 1], [c, r + 1], [c + 1, r + 1]]
  : [[c + 1, r], [c - 1, r], [c - 1, r - 1], [c, r - 1], [c - 1, r + 1], [c, r + 1]]);

// Minimum-cost assignment (Hungarian method, O(n³)); cost[i][j] for row i, column j. Returns col for each row.
function hungarian(cost) {
  const n = cost.length, INF = 1e18;
  const u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0;
    const minv = Array(n + 1).fill(INF), used = Array(n + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = INF, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) {
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = Array(n);
  for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1;
  return out;
}

// Rank of each value, scaled to 0..1 (ties broken by index), so a state's districts and tiles compare
// by order rather than by raw distance (Los Angeles's many small districts spread across the block).
const ranks = (vals) => {
  const idx = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b] || a - b);
  const out = Array(vals.length);
  idx.forEach((i, k) => { out[i] = vals.length > 1 ? k / (vals.length - 1) : 0.5; });
  return out;
};

const d2 = ([x0, y0], [x1, y1]) => (x0 - x1) ** 2 + (y0 - y1) ** 2;
// Odd-r cells within a pixel box, for searching.
function cellsAround(xmin, xmax, ymin, ymax) {
  const out = [];
  for (let r = Math.floor(ymin / 1.5) - 1; r <= Math.ceil(ymax / 1.5) + 1; r++)
    for (let c = Math.floor(xmin / Math.sqrt(3)) - 1; c <= Math.ceil(xmax / Math.sqrt(3)) + 1; c++) out.push([c, r]);
  return out;
}

// Empty cells that can't reach the outside without crossing occupied cells.
export function holes(occupied) {
  const pts = [...occupied].map((k) => k.split(",").map(Number));
  const c0 = Math.min(...pts.map((p) => p[0])) - 1, c1 = Math.max(...pts.map((p) => p[0])) + 1;
  const r0 = Math.min(...pts.map((p) => p[1])) - 1, r1 = Math.max(...pts.map((p) => p[1])) + 1;
  const outside = new Set([key(c0, r0)]), queue = [[c0, r0]];
  while (queue.length) {
    const [c, r] = queue.pop();
    for (const [a, b] of neighbors(c, r)) {
      const k = key(a, b);
      if (a < c0 || a > c1 || b < r0 || b > r1 || occupied.has(k) || outside.has(k)) continue;
      outside.add(k); queue.push([a, b]);
    }
  }
  const out = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!occupied.has(key(c, r)) && !outside.has(key(c, r))) out.push([c, r]);
  return out;
}

// One connected piece per state: move a stray cell to the neighboring state whose block it touches,
// taking back from that state the cell (on this state's border) that keeps both connected.
function pieces(cells) {
  const set = new Set(cells.map(([c, r]) => key(c, r))), seen = new Set(), out = [];
  for (const k of set) {
    if (seen.has(k)) continue;
    const comp = [k]; seen.add(k);
    for (let i = 0; i < comp.length; i++) {
      const [c, r] = comp[i].split(",").map(Number);
      for (const [a, b] of neighbors(c, r)) { const n = key(a, b); if (set.has(n) && !seen.has(n)) { seen.add(n); comp.push(n); } }
    }
    out.push(comp);
  }
  return out.sort((a, b) => b.length - a.length);
}

// seats: { ST: tiles } for the mainland. seeds: rough positions (SEED by default; a caller can add places
// SEED lacks, such as DC for the Electoral College map).
export function layoutStates(seats, seeds = SEED) {
  const sts = Object.keys(seats).sort();
  const seed0 = Object.fromEntries(sts.map((st) => [st, [seeds[st][0] * SPREAD * XSTRETCH, seeds[st][1] * SPREAD]]));
  const total = sts.reduce((a, st) => a + seats[st], 0);
  // Shape: cells nearest to the seed disks.
  const xs = sts.map((st) => seed0[st][0]), ys = sts.map((st) => seed0[st][1]);
  const cand = cellsAround(Math.min(...xs) - 15, Math.max(...xs) + 15, Math.min(...ys) - 15, Math.max(...ys) + 15)
    .map(([c, r]) => { const p = center(c, r); return { c, r, k: key(c, r), f: -sts.reduce((sum, st) => sum + WEIGHT(seats[st]) * Math.exp(-d2(p, seed0[st]) / (2 * SIGMA ** 2)), 0) }; })
    .sort((a, b) => a.f - b.f || a.k.localeCompare(b.k));
  const shape = cand.slice(0, total);
  // Fill enclosed holes with the outermost cells.
  for (let guard = 0; guard < 50; guard++) {
    const occ = new Set(shape.map((x) => x.k));
    const h = holes(occ);
    if (!h.length) break;
    for (const [c, r] of h) { shape.pop(); shape.unshift({ c, r, k: key(c, r), f: -Infinity }); }
  }

  // Optimal division with exact counts; re-center seeds and repeat.
  const slots = sts.flatMap((st) => Array(seats[st]).fill(st));
  let seed = { ...seed0 }, owner;
  for (let it = 0; it <= LLOYD; it++) {
    const pts = shape.map((x) => center(x.c, x.r));
    const cost = pts.map((p) => slots.map((st) => d2(p, seed[st])));
    const pick = hungarian(cost);
    owner = new Map(shape.map((x, i) => [x.k, slots[pick[i]]]));
    const next = {};
    for (const st of sts) {
      const mine = shape.filter((x) => owner.get(x.k) === st).map((x) => center(x.c, x.r));
      const m = [mine.reduce((a, p) => a + p[0], 0) / mine.length, mine.reduce((a, p) => a + p[1], 0) / mine.length];
      next[st] = [(seed0[st][0] + m[0]) / 2, (seed0[st][1] + m[1]) / 2];
    }
    seed = next;
  }

  // Repair: a state in several pieces gives each stray cell to a neighbor and takes one back.
  const cellsOf = (st) => [...owner].filter(([, s]) => s === st).map(([k]) => k.split(",").map(Number));
  for (let guard = 0; guard < 500; guard++) {
    const bad = sts.find((st) => pieces(cellsOf(st)).length > 1);
    if (!bad) break;
    const stray = pieces(cellsOf(bad)).slice(1).flat()[0];
    const [c, r] = stray.split(",").map(Number);
    const main = new Set(pieces(cellsOf(bad))[0]);
    let done = false;
    for (const [a, b] of neighbors(c, r)) {
      const other = owner.get(key(a, b));
      if (!other || other === bad) continue;
      // A cell of `other` touching bad's main piece that `other` can spare.
      const options = cellsOf(other).filter(([x, y]) => neighbors(x, y).some(([p, q]) => main.has(key(p, q))))
        .sort((u, v) => d2(center(...u), seed[bad]) - d2(center(...v), seed[bad]));
      for (const [x, y] of options) {
        owner.set(stray, other); owner.set(key(x, y), bad);
        if (pieces(cellsOf(other)).length === 1) { done = true; break; }
        owner.set(stray, bad); owner.set(key(x, y), other);
      }
      if (done) break;
    }
    if (!done) throw new Error(`can't join ${bad}`);
  }
  const blocks = Object.fromEntries(sts.map((st) => [st, cellsOf(st)]));
  return blocks;
}

// Alaska and Hawaii: compact blocks at the lower left, one empty cell away from the mainland. Adds them
// to blocks (mainland state -> cells) in place.
export function placeAlaskaHawaii(blocks, { AK: ak, HI: hi }) {
  const occ = new Set(Object.values(blocks).flat().map(([c, r]) => key(c, r)));
  const near = (c, r) => neighbors(c, r).some(([a, b]) => occ.has(key(a, b)) || neighbors(a, b).some(([x, y]) => occ.has(key(x, y))));
  const all0 = Object.values(blocks).flat();
  const minC0 = Math.min(...all0.map(([c]) => c)), maxR0 = Math.max(...all0.map(([, r]) => r));
  const place = (n, target) => {
    // n cells: the free cell nearest the target that isn't near the mainland, plus its nearest free neighbors.
    const free = cellsAround(...[target[0] - 20, target[0] + 20, target[1] - 20, target[1] + 20])
      .filter(([c, r]) => !occ.has(key(c, r)) && !near(c, r))
      .sort((a, b) => d2(center(...a), target) - d2(center(...b), target) || key(...a).localeCompare(key(...b)));
    const got = [free[0]];
    while (got.length < n) {
      const nb = free.find(([c, r]) => !got.some(([x, y]) => x === c && y === r) && got.some(([x, y]) => neighbors(x, y).some(([p, q]) => p === c && q === r)));
      got.push(nb);
    }
    for (const [c, r] of got) occ.add(key(c, r));
    return got;
  };
  const corner = center(minC0, maxR0);
  if (ak) blocks.AK = place(ak, [corner[0] + 2, corner[1] - 2]);
  if (hi) blocks.HI = place(hi, [corner[0] + 7, corner[1] + 1]);
}

export function build() {
  const congresses = [119, 120].filter((n) => existsSync(`public/maps/cd${n}/us.json`));
  const us = readTopo(`public/maps/cd${congresses[0]}/us.json`);
  const seats = {};
  for (const f of us.features) if (!DELEGATES.includes(f.properties.st)) seats[f.properties.st] = (seats[f.properties.st] ?? 0) + 1;
  const { AK: ak, HI: hi, ...mainland } = seats;
  const blocks = layoutStates(mainland);
  placeAlaskaHawaii(blocks, { AK: ak, HI: hi });
  // Shift so the smallest column and row are 0 (rows keep their parity so the hex offsets stay right).
  const all = Object.values(blocks).flat();
  let minC = Math.min(...all.map(([c]) => c)), minR = Math.min(...all.map(([, r]) => r));
  if (minR % 2) minR -= 1;
  for (const st of Object.keys(blocks)) blocks[st] = blocks[st].map(([c, r]) => [c - minC, r - minR]);
  const rows = Math.max(...Object.values(blocks).flat().map(([, r]) => r)) + 1;

  const out = { note: "Generated by scripts/maps/tiles.mjs from public/maps boundary files. One hexagon per House district (odd-r offset grid: odd rows shift half a tile right).", rows, congresses: {} };
  out.cols = Math.max(...Object.values(blocks).flat().map(([c]) => c)) + 1;
  // Delegates: one row under the grid.
  const delegRow = rows + 1 + ((rows + 1) % 2);
  for (const n of congresses) {
    const geo = readTopo(`public/maps/cd${n}/us.json`);
    const byState = {};
    for (const f of geo.features) {
      const st = f.properties.st;
      if (DELEGATES.includes(st)) continue;
      (byState[st] ??= []).push({ cd: f.properties.cd, geom: f.geometry });
    }
    const tiles = [];
    // States whose lines didn't change keep the earlier Congress's tiles, so a district stays put.
    const meta = JSON.parse(readFileSync("public/maps/meta.json", "utf8"));
    const prev = out.congresses[n - 1];
    for (const st of Object.keys(byState).sort()) {
      if (prev && n === 120 && !(meta.changed120 ?? []).includes(st)) { tiles.push(...prev.tiles.filter((t) => t.st === st)); continue; }
      let ds = byState[st];
      const detail = `public/maps/cd${n}/${st}.json`;
      if (existsSync(detail)) {
        const g = readTopo(detail);
        const m = new Map(g.features.map((f) => [f.properties.cd, f.geometry]));
        ds = ds.map((d) => ({ ...d, geom: m.get(d.cd) ?? d.geom }));
      }
      // Detailed state files (above) give better centroids than the simplified national one.
      ds.sort((a, b) => a.cd - b.cd);
      const dc = ds.map((d) => centroid(d.geom));
      const cells = blocks[st];
      if (cells.length !== ds.length) throw new Error(`${st}: ${cells.length} tiles for ${ds.length} districts in the ${n}th`);
      const cc = cells.map(([c, r]) => center(c, r));
      const dx = ranks(dc.map((p) => p[0])), dy = ranks(dc.map((p) => -p[1]));   // north = top
      const tx = ranks(cc.map((p) => p[0])), ty = ranks(cc.map((p) => p[1]));
      const cost = ds.map((_, i) => cells.map((_, j) => (dx[i] - tx[j]) ** 2 + (dy[i] - ty[j]) ** 2));
      const pick = hungarian(cost);
      ds.forEach((d, i) => tiles.push({ st, cd: d.cd, col: cells[pick[i]][0], row: cells[pick[i]][1] }));
    }
    const delegates = DELEGATES.filter((st) => geo.features.some((f) => f.properties.st === st))
      .map((st, i) => ({ st, cd: 0, col: i * 2, row: delegRow }));
    out.congresses[n] = { tiles, delegates };
  }
  out.delegateRow = delegRow;
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = build();
  writeFileSync(OUT, JSON.stringify(out) + "\n");
  // Quick text picture of the layout, for checking by eye.
  const t = out.congresses[119].tiles;
  const grid = Array.from({ length: out.rows }, () => Array(out.cols).fill(" ."));
  for (const x of t) grid[x.row][x.col] = x.st;
  console.log(grid.map((row, r) => (r % 2 ? " " : "") + row.join("")).join("\n"));
  console.log(`${t.length} tiles, ${out.cols}×${out.rows}; written to ${OUT}`);
}
