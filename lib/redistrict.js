// Which House district an address will be in under the next Congress's lines, for states whose
// lines change (public/maps/meta.json `changed120`). Runs in the browser on the geocoded point the
// lookup returns; the point is not stored or sent anywhere else.
//
// The district files are simplified for display (scripts/maps/build.mjs: 60 m interval, then
// quantized), so a point close to a line between two districts can land on the wrong side. Within
// NEAR_LINE_M of another district the result names both and points to the county elections office
// instead of picking one.
import { containing } from "./geo.js";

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
export function nextDistrict({ state, changed, congressNow, nextCongress = 120, districtsNow, approximate, point, features }) {
  if (!state || !(changed ?? []).includes(state) || congressNow !== nextCongress - 1) return null;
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
