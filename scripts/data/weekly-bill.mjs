// "This week's bill": works out every week's pick once, here, by the rule in lib/weeklyBill.js, and
// writes public/data/weekly-bill.json for the home card and the story page. The rule needs every
// bill milestone and every bill roll call since coverage began (a bill picked once is skipped
// later, so each pick depends on the ones before); reading those from each visitor's browser took
// about 2 s per visit and hit the database's statement timeout. Run by the build-weekly-bill
// workflow after each bills or votes ingest.
//   node scripts/data/weekly-bill.mjs            (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or SUPABASE_READ_KEY)
//   node scripts/data/weekly-bill.mjs --dry-run  (print a summary; write nothing)
import { amendedMap, changedAfter, AMENDED_CODES } from "../../lib/earlierText.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { TYPES, weekEnd, lastCompletedWeek, weeklyPicks } from "../../lib/weeklyBill.js";

export const OUT = "public/data/weekly-bill.json";
// Coverage starts with the 118th Congress (Jan 3, 2023); the Saturday-to-Friday week holding it began Dec 31, 2022.
export const FIRST_WEEK = "2022-12-31";
// Only what the rule, the archive list and the home card need (the card's "where it stands" reads the milestones).
export const BILL_COLS = ["congress", "bill_type", "number", "title", "short_title", "name", "introduced_date", "reported_date",
  "passed_house_date", "failed_house_date", "passed_senate_date", "failed_senate_date", "presented_date", "vetoed_date",
  "became_law_date", "law_number"];
const VOTE_COLS = "vote_id,chamber,voted_at,question,result,bill_congress,bill_type,bill_number";
const MILESTONES = ["became_law_date", "vetoed_date", "passed_house_date", "passed_senate_date", "failed_house_date", "failed_senate_date"];

export const todayEastern = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

// The file: the last completed week, and each week that has a pick, newest first, with just what
// the pages show. Weeks without a pick are left out (the pages skip them). No build time in it, so
// the file only changes, and is only committed, when a pick or the latest week changes.
export function buildWeeklyBill(bills, votes, { today }) {
  const latest = lastCompletedWeek(today);
  const picks = weeklyPicks(bills, votes, { from: FIRST_WEEK, to: latest })
    .filter((w) => w.pick)
    .map(({ week, pick }) => ({
      week,
      pick: {
        tier: pick.tier, outcome: pick.outcome, rollCalls: pick.rollCalls, vote_id: pick.vote_id,
        bill: Object.fromEntries(BILL_COLS.map((k) => [k, pick.bill[k] ?? null])),
      },
    }));
  return { first_week: FIRST_WEEK, latest, picks };
}

async function paged(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) return out;
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const { getClient } = await import("../ingest/lib.mjs");
  const db = getClient({ readOnly: true });
  const today = todayEastern();
  const to = weekEnd(lastCompletedWeek(today));
  const or = MILESTONES.map((k) => `and(${k}.gte.${FIRST_WEEK},${k}.lte.${to})`).join(",");
  const [bills, votes] = await Promise.all([
    paged(() => db.from("bills").select(BILL_COLS.join(",")).in("bill_type", TYPES).or(or).order("congress").order("bill_type").order("number")),
    paged(() => db.from("votes").select(VOTE_COLS).in("bill_type", TYPES).lte("voted_at", `${to}T23:59:59-05:00`).order("vote_id")),
  ]);
  const { data: texts, error } = await db.from("bill_text_versions").select("congress,bill_type,number,version_code,version_date").in("version_code", AMENDED_CODES).limit(1000);
  if (error) throw error;
  const amended = amendedMap(texts);
  for (const v of votes) v.changed_on = changedAfter(v, amended)?.date;
  const file = buildWeeklyBill(bills, votes, { today });
  const cur = file.picks[0];
  console.log(`read ${bills.length} bills, ${votes.length} roll calls; ${file.picks.length} weekly picks through the week of ${file.latest}`);
  console.log(cur ? `current pick: week of ${cur.week}: ${cur.pick.bill.bill_type} ${cur.pick.bill.number} (${cur.pick.bill.congress}th), ${cur.pick.outcome}` : "no pick yet");
  if (!file.picks.length && bills.length) throw new Error("bills were read but no week has a pick: refusing to write an empty file");
  if (dryRun) { console.log("dry run: nothing written"); return; }
  const text = `${JSON.stringify(file)}\n`;
  let old = null;
  try { old = readFileSync(OUT, "utf8"); } catch { /* first run */ }
  if (old === text) { console.log(`${OUT}: unchanged`); return; }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, text);
  console.log(`${OUT}: written (${text.length.toLocaleString()} bytes)`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
