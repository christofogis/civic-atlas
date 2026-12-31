// Builds public/data/congress/<n>.json: what one Congress did, from the public bills and votes tables
// (publishable key). For /congress/<n>. Measures are the kinds that can become law: H.R., S., H.J.Res.
// and S.J.Res. (simple and concurrent resolutions can't). Runs daily after the bills job; for two months
// after a Congress ends it also rebuilds the last one, since late signatures and law numbers still arrive.
//   node scripts/data/congress-summary.mjs [congress]
import { mkdirSync, writeFileSync } from "node:fs";
import { PostgrestClient } from "@supabase/postgrest-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../../src/lib/config.js";
import { congressOn } from "../../lib/congress.js";
import { billName } from "../../lib/billTitles.js";
import { amendedMap, changedAfter, concurrenceBill, AMENDED_CODES } from "../../lib/earlierText.js";
import { isNaming } from "../../lib/lawKind.js";
import { voteKind } from "../../src/lib/voteKind.js";

const db = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
const all = async (make) => {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make().range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
};
const TYPES = ["hr", "s", "hjres", "sjres"];
const DAY = 86_400_000;
const median = (xs) => { const s = [...xs].sort((a, z) => a - z), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

async function build(congress) {
  const bills = await all(() => db.from("bills").select("bill_type,number,title,short_title,name,policy_area,introduced_date,passed_house_date,passed_senate_date,vetoed_date,became_law_date,law_number,summary_text_replaced")
    .eq("congress", congress).in("bill_type", TYPES).order("bill_type").order("number"));
  if (!bills.length) return;
  const votes = await all(() => db.from("votes").select("vote_id,chamber,voted_at,question,description,result,bill_congress,bill_type,bill_number").eq("congress", congress).not("bill_number", "is", null).order("vote_id"));
  const amended = amendedMap(await all(() => db.from("bill_text_versions").select("congress,bill_type,number,version_code,version_date").eq("congress", congress).in("version_code", AMENDED_CODES).order("bill_type").order("number").order("version_code")));
  const recorded = new Map();
  for (const v of votes) {
    if (voteKind(v).kind !== "passage" || !/^(Passed|Agreed|Bill Passed|Joint Resolution Passed|Motion Agreed|Motion to Concur|Veto Overridden)/i.test(v.result ?? "")) continue;
    if (changedAfter(v, amended)) continue; // a recorded vote on text the other chamber later changed
    const c = concurrenceBill(v), k = c ? `${c.bill_type}${c.number}` : `${v.bill_type}${v.bill_number}`;
    recorded.set(k, new Set([...(recorded.get(k) ?? []), v.chamber]));
  }
  const laws = bills.filter((b) => b.became_law_date).map((b) => {
    const rec = recorded.get(`${b.bill_type}${b.number}`) ?? new Set();
    return { t: b.bill_type, n: b.number, name: billName(b), date: b.became_law_date, law: b.law_number, area: b.policy_area, naming: isNaming(b) || undefined,
      house: rec.has("house") || undefined, senate: rec.has("senate") || undefined, replaced: b.summary_text_replaced || undefined,
      days: b.introduced_date ? Math.round((new Date(b.became_law_date) - new Date(b.introduced_date)) / DAY) : null };
  }).sort((a, z) => z.date.localeCompare(a.date) || a.name.localeCompare(z.name));
  const n = (f) => laws.filter(f).length;
  const areas = {};
  for (const l of laws) if (!l.naming) { const a = l.area ?? "None assigned yet"; areas[a] = (areas[a] ?? 0) + 1; }
  const days = laws.map((l) => l.days).filter((d) => d != null);
  const out = {
    congress, as_of: new Date().toISOString().slice(0, 10), over: congressOn() > congress,
    introduced: bills.length,
    one: bills.filter((b) => b.passed_house_date || b.passed_senate_date || b.became_law_date).length,
    both: bills.filter((b) => (b.passed_house_date && b.passed_senate_date) || b.became_law_date).length,
    vetoed: bills.filter((b) => b.vetoed_date).length,
    law: laws.length, naming: n((l) => l.naming),
    recorded: { both: n((l) => l.house && l.senate), house: n((l) => l.house && !l.senate), senate: n((l) => l.senate && !l.house), none: n((l) => !l.house && !l.senate) },
    days: { median: median(days), under30: days.filter((d) => d <= 30).length, overYear: days.filter((d) => d > 365).length },
    areas: Object.entries(areas).map(([area, count]) => ({ area, count })).sort((a, z) => z.count - a.count || a.area.localeCompare(z.area)),
    laws,
  };
  const dir = new URL("../../public/data/congress/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(`${congress}.json`, dir), JSON.stringify(out) + "\n");
  console.log({ ...out, laws: laws.length });
}

const arg = Number(process.argv[2]);
const now = congressOn();
const twoMonthsAgo = congressOn(new Date(Date.now() - 60 * DAY).toISOString().slice(0, 10));
for (const c of arg ? [arg] : [...new Set([twoMonthsAgo, now])]) await build(c);
