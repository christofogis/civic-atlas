// Builds public/data/bill-funnel.json: how many bills and resolutions of the current Congress were
// introduced, passed at least one chamber, passed both (or went further), and became law. The stage of
// each bill comes from lib/billStages.js, so the counts match the Bills page. Reads only public data
// (publishable key). Runs daily after the bills job (.github/workflows/build-bill-funnel.yml).
import { writeFileSync } from "node:fs";
import { PostgrestClient } from "@supabase/postgrest-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../../src/lib/config.js";
import { congressOn } from "../../lib/congress.js";
import { billStage } from "../../lib/billStages.js";

const db = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
const congress = congressOn();
const COLS = "number,bill_type,reported_date,passed_house_date,passed_senate_date,presented_date,vetoed_date,became_law_date";
const rows = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("bills").select(COLS).eq("congress", congress).order("bill_type").order("number").range(from, from + 999);
  if (error) throw new Error(`read bills: ${error.message}`);
  rows.push(...data);
  if (data.length < 1000) break;
}
const stages = rows.map(billStage);
const n = (keys) => stages.filter((s) => keys.includes(s)).length;
const out = {
  congress, as_of: new Date().toISOString().slice(0, 10),
  introduced: rows.length,
  oneChamber: n(["senate", "house", "both", "president", "vetoed", "law"]),
  bothChambers: n(["both", "president", "vetoed", "law"]),
  law: n(["law"]),
};
writeFileSync(new URL("../../public/data/bill-funnel.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(out);
