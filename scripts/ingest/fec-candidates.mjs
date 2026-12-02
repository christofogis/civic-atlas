// Candidates who have filed with the FEC for every election the site shows (House: next election;
// Senate: the next three, one per class), with totals.
// Source: OpenFEC /candidates/totals/ (needs DATA_GOV_API_KEY). Names are as filed; no
// contributor data. Run weekly with the other FEC jobs.
//   node scripts/ingest/fec-candidates.mjs [--dry-run] [--year 2030]  (--year loads one cycle only)
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { ingestCycles } from "../../lib/filers.js";
import { senateClassFor } from "../../lib/upForElection.js";

const API = "https://api.open.fec.gov/v1";
const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STATUS = { I: "Incumbent", C: "Challenger", O: "Open seat" };

async function getJson(url, key) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(1200);
    const res = await fetch(url, { headers: { "X-Api-Key": key, Accept: "application/json" } });
    if (res.status === 429) { await sleep(120_000); continue; }
    if (!res.ok) throw new Error(`OpenFEC HTTP ${res.status} for ${new URL(url).pathname}`);
    return res.json();
  }
  throw new Error("OpenFEC: still rate limited");
}

// Which states have a Senate seat on year's ballot, from Senate terms' class (class 3: 2028, class 1: 2030, class 2: 2032). OpenFEC's
// election_year filter matches any year in a candidate's election_years, so a candidate from another
// class can come back; rows for a state with no seat on that year's ballot are dropped.
async function senateStatesByYear(db, years) {
  if (!db) return null;
  const terms = await fetchAll(db, "terms", "state,senate_class,chamber");
  const out = new Map();
  for (const y of years) out.set(y, new Set(terms.filter((t) => t.chamber === "senate" && t.senate_class === senateClassFor(y)).map((t) => t.state)));
  return out;
}

async function pagesOf(path, params, key) {
  const out = [];
  let page = 1, pages = 1;
  do {
    const q = new URLSearchParams({ ...params, per_page: "100", page: String(page) });
    const data = await getJson(`${API}${path}?${q}`, key);
    pages = data.pagination?.pages ?? 1;
    out.push(...(data.results ?? []));
    page++;
  } while (page <= pages);
  return out;
}

async function run(db) {
  const key = process.env.DATA_GOV_API_KEY;
  if (!key) throw new Error("DATA_GOV_API_KEY must be set");
  const only = Number(args[args.indexOf("--year") + 1]) || null;
  const cycles = ingestCycles().filter((c) => !only || c.year === only);
  const byFec = new Map();
  if (db) {
    for (const m of await fetchAll(db, "members", "bioguide_id,fec_candidate_ids")) {
      for (const id of m.fec_candidate_ids ?? []) byFec.set(id, m.bioguide_id);
    }
  }
  const seatStates = await senateStatesByYear(db, cycles.map((c) => c.year));
  const rows = [];
  const counts = []; // per cycle and office, for the log
  // Every filer comes from /candidates/; money from /candidates/totals/ for the two-year period
  // ending in the election year (election_full=false), so senators (six-year terms) and House
  // candidates are counted over the same span. Before anyone has reported for that period,
  // there are no totals and receipts stay empty.
  for (const { year, offices } of cycles) {
    for (const office of offices) {
      const filers = await pagesOf("/candidates/", { election_year: String(year), office, is_active_candidate: "true", sort: "name" }, key);
      const totals = new Map((await pagesOf("/candidates/totals/", { election_year: String(year), cycle: String(year), election_full: "false", office }, key))
        .map((t) => [t.candidate_id, t]));
      if (DRY && office === "H" && year === cycles[0].year) console.log("sample:", JSON.stringify(filers[0]), JSON.stringify([...totals.values()][0] ?? null));
      let kept = 0, wrongClass = 0;
      for (const c of filers) {
        if (!c.candidate_id || !c.state) continue;
        if (office === "S" && seatStates && !seatStates.get(year)?.has(c.state)) { wrongClass++; continue; }
        const t = totals.get(c.candidate_id);
        kept++;
        rows.push({
          fec_candidate_id: c.candidate_id, election_year: year, name: c.name, party: c.party_full ?? null,
          office, state: c.state, district: office === "H" ? Number(c.district_number ?? c.district ?? 0) : null,
          incumbent_challenge: STATUS[c.incumbent_challenge] ?? c.incumbent_challenge_full ?? null,
          first_file_date: c.first_file_date?.slice(0, 10) ?? null,
          candidate_status: c.candidate_status ?? null,
          has_raised_funds: typeof c.has_raised_funds === "boolean" ? c.has_raised_funds : null,
          receipts: t?.receipts ?? null, disbursements: t?.disbursements ?? null,
          cash_on_hand: t?.cash_on_hand_end_period ?? null, coverage_end_date: t?.coverage_end_date?.slice(0, 10) ?? null,
          bioguide_id: byFec.get(c.candidate_id) ?? null,
        });
        if (DRY && office === "S" && c.state === "CA") console.log(`  ${year} CA Senate filer: ${c.name} ${c.party_full} ${c.incumbent_challenge ?? "-"} first filed ${c.first_file_date?.slice(0, 10)} raised=${c.has_raised_funds}`);
      }
      counts.push({ year, office, kept, wrongClass });
      console.log(`${year} ${office === "H" ? "House" : "Senate"}: ${filers.length} listed, ${kept} kept${wrongClass ? `, ${wrongClass} dropped (state has no Senate seat on that year's ballot)` : ""}, ${totals.size} with ${year - 1}–${year} totals`);
    }
  }
  // Guard: an empty or failed listing must not wipe the table.
  if (rows.length === 0) throw new Error("OpenFEC returned no candidates; nothing changed");
  if (DRY) { console.log(`dry run: ${rows.length} candidates, nothing written`); return { rows_inserted: 0, rows_updated: 0 }; }
  await upsertBatches(db, "candidates", rows, "fec_candidate_id,election_year");
  // Candidates no longer listed as active for a cycle we loaded are removed. A cycle that returned
  // nothing is left alone (an empty answer is more likely a failed listing than a field with no one).
  const have = new Set(rows.map((r) => `${r.fec_candidate_id}|${r.election_year}`));
  const loaded = new Set(rows.map((r) => r.election_year));
  const stored = await fetchAll(db, "candidates", "fec_candidate_id,election_year");
  const gone = stored.filter((s) => loaded.has(s.election_year) && !have.has(`${s.fec_candidate_id}|${s.election_year}`));
  for (const year of loaded) {
    const ids = gone.filter((g) => g.election_year === year).map((g) => g.fec_candidate_id);
    for (let i = 0; i < ids.length; i += 200) {
      await db.from("candidates").delete().eq("election_year", year).in("fec_candidate_id", ids.slice(i, i + 200));
    }
  }
  console.log(`saved ${rows.length}; removed ${gone.length} no longer active; ${rows.filter((r) => r.bioguide_id).length} matched to members`);
  return { rows_inserted: 0, rows_updated: rows.length, rows_deleted: gone.length };
}

if (DRY) await run(process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_READ_KEY) ? getClient({ readOnly: true }) : null);
else { const db = getClient(); await withRun(db, "fec-candidates", () => run(db)); }
