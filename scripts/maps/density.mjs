// People per square mile of land for each House district, for the map's density shading.
// Writes public/maps/cd119/density.json and public/maps/cd120/density.json.
//   GEO_DIR=/tmp/geo node scripts/maps/density.mjs      (after scripts/maps/facts.mjs)
// Inputs, downloaded by .github/workflows/build-maps.yml (keyless Census files):
//   land area: the ALAND field (square meters of land) of the Census boundary files the map is drawn from,
//     cb_2025_us_cd119_500k for the 119th Congress and TIGER/Line 2026 tl_2026_{state}_cd120 for the 120th.
//   population: the district's American Community Survey 5-year estimate (public/maps/cd119/facts.json).
//     For the 120th Congress, states whose lines didn't change keep their districts' figures. In states that
//     redrew, the Census Bureau hasn't published figures for the new districts, so each new district gets the
//     state's population divided by its number of districts (districts are drawn to equal population);
//     these are marked "state_average".
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import mapshaper from "mapshaper";

const GEO = process.env.GEO_DIR ?? "/tmp/geo";
const SQ_M_PER_SQ_MI = 2589988.110336;
const FIPS = {
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL",
  "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME",
  "24": "MD", "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH",
  "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI",
  "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI",
  "56": "WY", "60": "AS", "66": "GU", "69": "MP", "72": "PR", "78": "VI",
};
const cdOf = (code) => (code === "00" || code === "98" ? 0 : /^\d+$/.test(code) ? Number(code) : null);

// Land area per district, summed over a Congress's shapefiles: "CA-12" -> square miles.
async function landArea(dir, field) {
  const files = readdirSync(join(GEO, dir)).filter((f) => f.endsWith(".shp")).map((f) => `"${join(GEO, dir, f)}"`);
  const tmp = `/tmp/aland-${dir}.json`;
  await mapshaper.runCommands(`-i ${files.join(" ")} combine-files -merge-layers force -filter-fields STATEFP,${field},ALAND -o "${tmp}" format=json`);
  const out = {};
  for (const r of JSON.parse(readFileSync(tmp, "utf8"))) {
    const st = FIPS[r.STATEFP], cd = cdOf(r[field]);
    if (!st || cd == null) continue;
    const k = `${st}-${cd}`;
    out[k] = (out[k] ?? 0) + Number(r.ALAND) / SQ_M_PER_SQ_MI;
  }
  return out;
}

export function densities(area, popOf) {
  const districts = {};
  for (const [k, sqmi] of Object.entries(area).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))) {
    const p = popOf(k);
    if (!p || !(sqmi > 0)) continue;
    districts[k] = { population: p.population, land_sq_mi: Math.round(sqmi * 10) / 10, per_sq_mi: Math.round((p.population / sqmi) * 10) / 10, ...(p.basis ? { basis: p.basis } : {}) };
  }
  return districts;
}

async function main() {
  const facts = JSON.parse(readFileSync("public/maps/cd119/facts.json", "utf8"));
  const meta = JSON.parse(readFileSync("public/maps/meta.json", "utf8"));
  const changed = new Set(meta.changed120 ?? []);
  const source = (lines) => ({
    land: `U.S. Census Bureau, ALAND (land area) field of ${lines}`,
    population: `U.S. Census Bureau, American Community Survey ${facts.years} 5-year estimates, 119th Congress districts`,
  });

  const a119 = await landArea("cd119", "CD119FP");
  const d119 = densities(a119, (k) => (facts.districts[k]?.population ? { population: facts.districts[k].population } : null));
  writeFileSync("public/maps/cd119/density.json", JSON.stringify({ source: source(meta.sources?.cd119 ?? "the 119th Congress boundary file"), years: facts.years, districts: d119 }) + "\n");
  console.log(`119th: ${Object.keys(d119).length} districts`);

  if (!existsSync(join(GEO, "cd120"))) return;
  // State population (ACS) and number of districts, for states whose lines changed.
  const statePop = {}, stateSeats120 = {};
  for (const [k, f] of Object.entries(facts.districts)) { const st = k.split("-")[0]; statePop[st] = (statePop[st] ?? 0) + (f.population ?? 0); }
  const a120 = await landArea("cd120", "CD120FP");
  for (const k of Object.keys(a120)) { const st = k.split("-")[0]; stateSeats120[st] = (stateSeats120[st] ?? 0) + 1; }
  const d120 = densities(a120, (k) => {
    const st = k.split("-")[0];
    if (!changed.has(st)) return facts.districts[k]?.population ? { population: facts.districts[k].population } : null;
    return statePop[st] ? { population: Math.round(statePop[st] / stateSeats120[st]), basis: "state_average" } : null;
  });
  writeFileSync("public/maps/cd120/density.json", JSON.stringify({ source: source(meta.sources?.cd120 ?? "the 120th Congress boundary files"), years: facts.years, state_average: [...changed], districts: d120 }) + "\n");
  console.log(`120th: ${Object.keys(d120).length} districts (${[...changed].join(", ")} use state averages)`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
