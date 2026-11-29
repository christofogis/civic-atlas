// Which House district an address will be in under the next Congress's lines, for states whose
// lines change (public/maps/meta.json `changed120`). By default (option (b)) it runs in the browser
// on the geocoded point the lookup returns; the point is not stored or sent anywhere else.
//
// The district files are simplified for display (scripts/maps/build.mjs: 60 m interval, then
// quantized), so a point close to a line between two districts can land on the wrong side. Within
// NEAR_LINE_M of another district the result names both and points to the county elections office
// instead of picking one.
import { containing } from "./geo.js";

// Option (a), prepared but off: ask Geocodio for cd120 in the same call as cd119, so the new
// district is Geocodio's answer rather than our simplified-polygon test. Geocodio bills each field
// as an extra lookup (2,500/day free tier), so every lookup would cost one more while it's on.
// Waiting on Chris's decision about the cost. When on, the browser polygon test is used only to
// draw the map, and the near-line message isn't needed.
export const GEOCODIO_CD120 = false;

// Census state FIPS codes, for the TIGER/Line file name of a state (tl_2026_06_cd120 for CA).
export const STATE_FIPS = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09", DE: "10", DC: "11", FL: "12", GA: "13", HI: "15",
  ID: "16", IL: "17", IN: "18", IA: "19", KS: "20", KY: "21", LA: "22", ME: "23", MD: "24", MA: "25", MI: "26", MN: "27",
  MS: "28", MO: "29", MT: "30", NE: "31", NV: "32", NH: "33", NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38", OH: "39",
  OK: "40", OR: "41", PA: "42", RI: "44", SC: "45", SD: "46", TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53",
  WV: "54", WI: "55", WY: "56", AS: "60", GU: "66", MP: "69", PR: "72", VI: "78",
};
// The state's 120th Congress TIGER/Line file: { name: "tl_2026_06_cd120", url }, or null.
export function tigerFile(st) {
  const f = STATE_FIPS[st];
  if (!f) return null;
  const name = `tl_2026_${f}_cd120`;
  return { name, url: `https://www2.census.gov/geo/tiger/TIGER2026/CD/${name}.zip` };
}

// 60 m simplification + ~12 m quantization + ~11 m from rounding the point to 4 decimals, plus
// geocoder error for an interpolated address, with room to spare.
export const NEAR_LINE_M = 150;

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

// Distance in meters from (lon, lat) to segment a–b, on a local flat projection (fine at these scales).
function segmentMeters(lon, lat, a, b) {
  const k = Math.cos(rad(lat));
  const ax = rad(a[0] - lon) * k * R, ay = rad(a[1] - lat) * R;
  const bx = rad(b[0] - lon) * k * R, by = rad(b[1] - lat) * R;
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

const polygonsOf = (g) => (g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []);

// Shortest distance in meters from the point to a feature's outline (any ring), or Infinity.
export function metersToOutline(feature, lon, lat) {
  let best = Infinity;
  for (const poly of polygonsOf(feature.geometry)) {
    for (const ring of poly) {
      for (let i = 1; i < ring.length; i++) best = Math.min(best, segmentMeters(lon, lat, ring[i - 1], ring[i]));
    }
  }
  return best;
}

// A district's short label: "CA-46", or "UT at-large" style for a single seat (cd 0).
export const districtLabel = (st, cd) => (cd === 0 ? `${st}-AL` : `${st}-${cd}`);

// The comparison for one lookup, or null when there's nothing to say (lines unchanged in this
// state, or the next Congress has already begun).
//   { kind: "known", state, now, next, same }    the point is clearly inside one new district
//   { kind: "near_line", state, now, candidates } within NEAR_LINE_M of two or more new districts
//   { kind: "needs_address", state }              no precise point (ZIP code, or several districts)
//   { kind: "unplaced", state, now }              the point is outside every new district polygon
// `features` are the next Congress's districts for the state (GeoJSON, properties { st, cd }).
// `exactNext`: the next Congress's district(s) from Geocodio (option (a)); when given, it decides
// and `point`/`features` aren't consulted.
export function nextDistrict({ state, changed, congressNow, nextCongress = 120, districtsNow, approximate, point, features, exactNext = null }) {
  if (!state || !(changed ?? []).includes(state) || congressNow !== nextCongress - 1) return null;
  if (exactNext) {
    if (approximate || exactNext.length !== 1 || (districtsNow ?? []).length !== 1) return { kind: "needs_address", state };
    return { kind: "known", state, now: districtsNow[0], next: exactNext[0], same: exactNext[0] === districtsNow[0] };
  }
  if (approximate || !point || (districtsNow ?? []).length !== 1) return { kind: "needs_address", state };
  const now = districtsNow[0];
  const mine = (features ?? []).filter((f) => f.properties?.st === state);
  const { lat, lng } = point;
  const inside = containing(mine, lng, lat);
  const near = new Set();
  if (inside) near.add(inside.properties.cd);
  for (const f of mine) {
    if (near.has(f.properties.cd)) continue;
    if (metersToOutline(f, lng, lat) < NEAR_LINE_M) near.add(f.properties.cd);
  }
  if (near.size > 1) return { kind: "near_line", state, now, candidates: [...near].sort((a, b) => a - b) };
  if (!inside) return { kind: "unplaced", state, now };
  const next = inside.properties.cd;
  return { kind: "known", state, now, next, same: next === now };
}
