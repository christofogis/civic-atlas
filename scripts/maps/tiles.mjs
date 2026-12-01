// Equal-population tile layout for the map page: one same-size hexagon per House district,
// grouped into state blocks placed roughly where each state sits, so each tile stands for about the
// same number of people. Built from the committed boundary files in public/maps/ (no downloads):
//   node scripts/maps/tiles.mjs        writes public/maps/tiles.json
// Deterministic: the same inputs always give the same layout.
//
// Method
// 1. Each state's target point is its outline's centroid (states.json) on a simple equal-area-like
//    projection (longitude scaled by cos 38°). Alaska and Hawaii get fixed targets below the West Coast.
// 2. States grow on a hexagon grid at the same time, one tile per turn, the state with the largest
//    share of its seats still unplaced going first. A state takes the free tile next to its block that
//    is closest to its target and touches most of its own tiles, so blocks stay compact and crowded
//    states (the Northeast) push their neighbors outward instead of overlapping.
// 3. Inside a state, districts are matched to tiles so that their order east-west and north-south
//    (by each district's centroid) follows the tiles' order, minimizing total distance (Hungarian method).
// Non-voting delegates (DC and the territories) are not apportioned by population, so they are listed
// in a separate row rather than in the state blocks.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { feature } from "topojson-client";

const OUT = "public/maps/tiles.json";
const DELEGATES = ["DC", "PR", "GU", "VI", "AS", "MP"];
const COS = Math.cos((38 * Math.PI) / 180);
const BLEND = 0.5;           // 0 = pure geography, 1 = pure seat share
const WIDTH = 56, HEIGHT = 30; // spread of the targets in hex units; tuned by eye for a compact layout
const FIXED = { AK: [-121.5, 27.5], HI: [-111.5, 25.5] }; // targets (lon, lat) placed below the West Coast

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
const key = (c, r) => `${c},${r}`;
const center = (c, r) => [Math.sqrt(3) * (c + 0.5 * (r & 1)), 1.5 * r];
const neighbors = (c, r) => (r & 1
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

export function layoutStates(seats, targets) {
  // targets: st -> [x, y] in hex units (y down). Returns st -> [[col,row], ...].
  const owner = new Map(), blocks = {};
  const states = Object.keys(seats).sort((a, b) => seats[b] - seats[a] || a.localeCompare(b));
  const d2 = ([x0, y0], [x1, y1]) => (x0 - x1) ** 2 + (y0 - y1) ** 2;
  const nearestFree = (t) => {
    // Search outward on the grid from the target's nearest cell.
    const r0 = Math.round(t[1] / 1.5), c0 = Math.round(t[0] / Math.sqrt(3));
    let best = null;
    for (let rad = 0; rad < 60 && !best; rad++) {
      for (let r = r0 - rad; r <= r0 + rad; r++) for (let c = c0 - rad; c <= c0 + rad; c++) {
        if (owner.has(key(c, r))) continue;
        const d = d2(center(c, r), t);
        if (!best || d < best.d || (d === best.d && key(c, r) < key(best.c, best.r))) best = { c, r, d };
      }
    }
    return [best.c, best.r];
  };
  const take = (st, c, r) => { owner.set(key(c, r), st); blocks[st].push([c, r]); };
  for (const st of states) { blocks[st] = []; take(st, ...nearestFree(targets[st])); }
  for (;;) {
    const open = states.filter((st) => blocks[st].length < seats[st]);
    if (!open.length) break;
    open.sort((a, b) => (seats[b] - blocks[b].length) / seats[b] - (seats[a] - blocks[a].length) / seats[a]
      || seats[b] - seats[a] || a.localeCompare(b));
    const st = open[0];
    // The block's own center pulls new tiles in as well as the target, which keeps blocks round.
    const own = blocks[st].map(([c, r]) => center(c, r));
    const mid = [own.reduce((s, p) => s + p[0], 0) / own.length, own.reduce((s, p) => s + p[1], 0) / own.length];
    let best = null;
    const seen = new Set();
    for (const [c, r] of blocks[st]) for (const [nc, nr] of neighbors(c, r)) {
      const k = key(nc, nr);
      if (owner.has(k) || seen.has(k)) continue;
      seen.add(k);
      const p = center(nc, nr);
      const same = neighbors(nc, nr).filter(([a, b]) => owner.get(key(a, b)) === st).length;
      const cost = 0.6 * d2(p, targets[st]) + d2(p, mid) - 2.2 * same;
      if (!best || cost < best.cost || (cost === best.cost && k < best.k)) best = { c: nc, r: nr, cost, k };
    }
    if (best) take(st, best.c, best.r);
    else take(st, ...nearestFree(mid));   // enclosed by neighbors: next free tile nearest its block
  }
  return blocks;
}

export function build() {
  const states = readTopo("public/maps/states.json");
  const target = {};
  for (const f of states.features) target[f.properties.st] = centroid(f.geometry);
  for (const [st, [lon, lat]] of Object.entries(FIXED)) target[st] = [lon * COS, lat];

  const congresses = [119, 120].filter((n) => existsSync(`public/maps/cd${n}/us.json`));
  const us = readTopo(`public/maps/cd${congresses[0]}/us.json`);
  const seats = {};
  for (const f of us.features) if (!DELEGATES.includes(f.properties.st)) seats[f.properties.st] = (seats[f.properties.st] ?? 0) + 1;

  // Projected targets -> hex units, y pointing down. The Northeast holds many seats in little land, so
  // each axis is a blend of geography and the seats' running share along that axis (a rough cartogram):
  // states keep their order, and crowded regions get room.
  const sts = Object.keys(seats);
  const warp = (vals) => {
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const order = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]);
    const share = Array(vals.length);
    let run = 0;
    for (const i of order) { share[i] = (run + seats[sts[i]] / 2) / 435; run += seats[sts[i]]; }
    return vals.map((v, i) => BLEND * share[i] + (1 - BLEND) * (v - lo) / (hi - lo));
  };
  const wx = warp(sts.map((st) => target[st][0])), wy = warp(sts.map((st) => -target[st][1]));
  const hexTargets = {};
  sts.forEach((st, i) => { hexTargets[st] = [wx[i] * WIDTH + 2, wy[i] * HEIGHT + 2]; });
  const blocks = layoutStates(seats, hexTargets);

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
