// Builds public/data/money/congress.json (every current member's campaign money for one cycle, with
// chamber medians) and congress-medians.json (medians only, for member pages), so the /money table
// loads one small file instead of whole finance tables in the browser.
//
//   node scripts/data/money-compare.mjs                 # read the public tables (publishable key)
//   node scripts/data/money-compare.mjs --inputs f.json # build from saved inputs (testing, seeding)
//
// Reads only public, read-only data (Row Level Security), so it needs no secret. Runs after the
// weekly FEC jobs (.github/workflows/build-money.yml). Rules: lib/moneyCompare.js.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PostgrestClient } from "@supabase/postgrest-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../../src/lib/config.js";
import { buildMoneyCompare, mediansFile, moneyCycle } from "../../lib/moneyCompare.js";

const OUT = new URL("../../public/data/money/", import.meta.url);

// Pages of 1,000 rows need a unique, stable order, or rows that tie on the sort key can be skipped or
// read twice across a page boundary. `order` lists the table's key columns (its primary key).
async function readAll(db, table, columns, order, cycle) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(columns);
    if (cycle) q = q.eq("cycle", cycle);
    for (const col of order) q = q.order(col);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw new Error(`read ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  const cycle = moneyCycle(today);
  let inputs;
  if (args.includes("--inputs")) {
    inputs = JSON.parse(readFileSync(args[args.indexOf("--inputs") + 1], "utf8"));
  } else {
    const db = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
    const seats = (await readAll(db, "seat_holders", "bioguide_id,chamber,state,district,party,seat_status", ["chamber", "state", "district", "bioguide_id"]))
      .filter((s) => s.seat_status === "serving");
    const members = await readAll(db, "members", "bioguide_id,first_name,last_name,official_full_name", ["bioguide_id"]);
    // "*" so the loans columns are picked up once their migration is applied.
    const finance = await readAll(db, "finance_summaries", "*", ["fec_candidate_id"], cycle);
    const bySize = await readAll(db, "finance_by_size", "fec_candidate_id,cycle,size_bucket,total", ["fec_candidate_id", "size_bucket"], cycle);
    const byState = await readAll(db, "finance_by_state", "fec_candidate_id,cycle,state,total", ["fec_candidate_id", "state"], cycle);
    const outside = await readAll(db, "outside_spending", "fec_candidate_id,cycle,support_oppose,total", ["fec_candidate_id", "committee_id", "support_oppose"], cycle);
    inputs = { seats, members, finance, bySize, byState, outside };
  }
  const full = buildMoneyCompare({ cycle, builtAt: new Date().toISOString(), ...inputs });
  const withData = full.rows.filter((r) => r.fecId).length;
  if (full.rows.length < 500 || withData < 400) throw new Error(`only ${full.rows.length} members, ${withData} with FEC totals: not writing`);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL("congress.json", OUT), JSON.stringify(full) + "\n");
  writeFileSync(new URL("congress-medians.json", OUT), JSON.stringify(mediansFile(full), null, 1) + "\n");
  console.log(`cycle ${cycle}: ${full.rows.length} members, ${withData} with FEC totals, reports through ${full.throughLatest}`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
