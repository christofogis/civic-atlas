// Builds public/data/member-medians.json: chamber medians for the "At a glance" comparisons on
// member pages (bills introduced, bills that became law, time in Congress, stock transactions).
//
//   node scripts/data/member-medians.mjs                 # read the public tables (publishable key)
//   node scripts/data/member-medians.mjs --inputs f.json # build from saved inputs (testing, seeding)
//
// Reads only public, read-only data (Row Level Security), so it needs no secret. Runs daily after the
// bills and trades jobs (.github/workflows/build-member-medians.yml). Rules: lib/memberMedians.js.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PostgrestClient } from "@supabase/postgrest-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../../src/lib/config.js";
import { buildMemberMedians } from "../../lib/memberMedians.js";

const OUT = new URL("../../public/data/", import.meta.url);

async function readAll(db, table, columns, filter = (q) => q) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await filter(db.from(table).select(columns)).order(columns.split(",")[0]).range(from, from + 999);
    if (error) throw new Error(`read ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  let inputs;
  if (args.includes("--inputs")) {
    inputs = JSON.parse(readFileSync(args[args.indexOf("--inputs") + 1], "utf8"));
  } else {
    const db = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
    inputs = {
      congresses: await readAll(db, "congresses", "number,start_date,end_date"),
      terms: await readAll(db, "terms", "bioguide_id,chamber,state,start_date,end_date"),
      seats: await readAll(db, "seat_holders", "bioguide_id,chamber,state,seat_status"),
      billStats: await readAll(db, "member_bill_stats", "bioguide_id,congress,chamber,sponsored"),
      laws: await readAll(db, "bills", "sponsor_bioguide_id,congress,bill_type,number", (q) => q.not("became_law_date", "is", null)),
      trades: await readAll(db, "member_trade_summary", "bioguide_id,trades"),
    };
  }
  const out = buildMemberMedians({ today, builtAt: new Date().toISOString(), ...inputs });
  const serving = out.serving.house.members + out.serving.senate.members;
  if (serving < 400 || !out.bills.length) throw new Error(`only ${serving} serving members, ${out.bills.length} bill medians: not writing`);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL("member-medians.json", OUT), JSON.stringify(out, null, 1) + "\n");
  console.log(`${serving} serving members; bill medians for ${out.bills.map((b) => `${b.congress} ${b.chamber}`).join(", ")}`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
