import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { feature } from "topojson-client";
import { nextDistrict, metersToOutline, districtLabel, NEAR_LINE_M } from "../lib/redistrict.js";

// Two districts side by side along longitude -118 (near Los Angeles): CA-45 west, CA-46 east.
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const features = [
  { properties: { st: "CA", cd: 45 }, geometry: { type: "Polygon", coordinates: [box(-118.2, 33.8, -118.0, 34.0)] } },
  { properties: { st: "CA", cd: 46 }, geometry: { type: "Polygon", coordinates: [box(-118.0, 33.8, -117.8, 34.0)] } },
];
const base = { state: "CA", changed: ["CA", "TX"], congressNow: 119, districtsNow: [45], approximate: false, features };

test("nothing to say for an unchanged state or once the new Congress has begun", () => {
  assert.equal(nextDistrict({ ...base, state: "NY" }), null);
  assert.equal(nextDistrict({ ...base, congressNow: 120 }), null);
  assert.equal(nextDistrict({ ...base, changed: [] }), null);
});

test("a ZIP code or a location spanning districts asks for a full address", () => {
  assert.deepEqual(nextDistrict({ ...base, approximate: true, point: { lat: 33.9, lng: -118.1 } }), { kind: "needs_address", state: "CA" });
  assert.equal(nextDistrict({ ...base, point: null }).kind, "needs_address");
  assert.equal(nextDistrict({ ...base, districtsNow: [45, 46], point: { lat: 33.9, lng: -118.1 } }).kind, "needs_address");
});

test("a point well inside a district gets its new number, same or different", () => {
  assert.deepEqual(nextDistrict({ ...base, point: { lat: 33.9, lng: -117.9 } }), { kind: "known", state: "CA", now: 45, next: 46, same: false });
  assert.deepEqual(nextDistrict({ ...base, point: { lat: 33.9, lng: -118.1 } }), { kind: "known", state: "CA", now: 45, next: 45, same: true });
});

test("a point close to a line between new districts names both instead of picking one", () => {
  // ~0.0005 degrees of longitude at 34N is about 46 m from the shared edge.
  const r = nextDistrict({ ...base, point: { lat: 33.9, lng: -118.0005 } });
  assert.deepEqual(r, { kind: "near_line", state: "CA", now: 45, candidates: [45, 46] });
  // ~0.005 degrees (about 460 m) away is clear.
  assert.equal(nextDistrict({ ...base, point: { lat: 33.9, lng: -118.005 } }).kind, "known");
});

test("near the outer edge (coast, state line) with no other district nearby is still one district", () => {
  assert.equal(nextDistrict({ ...base, point: { lat: 33.8005, lng: -118.1 } }).kind, "known");
});

test("a point outside every new district polygon is unplaced", () => {
  assert.deepEqual(nextDistrict({ ...base, point: { lat: 30, lng: -118.1 } }), { kind: "unplaced", state: "CA", now: 45 });
});

test("distance to an outline is in meters", () => {
  const d = metersToOutline(features[0], -118.1, 33.9); // 0.1 deg of latitude to the nearest edge... longitude edges are ~9.2 km
  assert.ok(Math.abs(d - 9240) < 100, String(d));
  assert.ok(NEAR_LINE_M >= 100 && NEAR_LINE_M <= 300);
});

test("labels", () => {
  assert.equal(districtLabel("CA", 46), "CA-46");
  assert.equal(districtLabel("WY", 0), "WY-AL");
});

test("works on the real 120th Congress file for California", () => {
  const topo = JSON.parse(readFileSync(new URL("../public/maps/cd120/CA.json", import.meta.url)));
  const fc = feature(topo, Object.values(topo.objects)[0]);
  // Downtown Sacramento (state capitol area): some California district, well away from the coast.
  const r = nextDistrict({ ...base, districtsNow: [7], features: fc.features, point: { lat: 38.5767, lng: -121.4934 } });
  assert.ok(["known", "near_line"].includes(r.kind), JSON.stringify(r));
  if (r.kind === "known") assert.ok(r.next >= 1 && r.next <= 52);
});
