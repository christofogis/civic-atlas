// "See it live" examples for the Learn pages (/learn/...): one record per concept, chosen by the
// fixed rules in lib/learnExamples.js, written to public/data/learn-examples.json so visitors'
// browsers read one small file instead of querying whole tables. Run by the build-weekly-bill
// workflow after each bills, votes or lobbying ingest.
//   node scripts/data/learn-examples.mjs            (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or SUPABASE_READ_KEY)
//   node scripts/data/learn-examples.mjs --dry-run  (print the picks; write nothing)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { buildLearnExamples, LAW_TYPES } from "../../lib/learnExamples.js";
import { congressOn } from "../../lib/congress.js";
import { todayEastern } from "../../lib/leadership.js";

export const OUT = "public/data/learn-examples.json";
const BILL = "congress,bill_type,number,title,short_title,name,introduced_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number,latest_action_date,latest_action_text";
const VOTE = "vote_id,chamber,voted_at,question,description,result,required,vote_type,yea_total,nay_total,source_url,bill_congress,bill_type,bill_number";
const daysBefore = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);

async function paged(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) return out;
  }
}
const one = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data ?? []; };

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const { getClient } = await import("../ingest/lib.mjs");
  const db = getClient({ readOnly: true });
  const today = todayEastern();
  const now = new Date().toISOString();
  const congress = congressOn(today);
  const [laws, onceBills, housePassed, votes, lobbying, meetings, roles] = await Promise.all([
    one(db.from("bills").select(BILL).not("became_law_date", "is", null).order("became_law_date", { ascending: false }).limit(50)),
    // Passed one chamber or both, never sent to the President; the rule keeps the one-chamber ones.
    paged(() => db.from("bills").select(BILL).in("bill_type", LAW_TYPES).is("presented_date", null).is("became_law_date", null)
      .or("passed_house_date.not.is.null,passed_senate_date.not.is.null").order("congress").order("bill_type").order("number")),
    paged(() => db.from("bills").select(BILL).in("bill_type", LAW_TYPES).gte("passed_house_date", daysBefore(today, 365)).order("congress").order("bill_type").order("number")),
    paged(() => db.from("votes").select(VOTE).order("vote_id")),
    one(db.from("bill_lobbying_totals").select("congress,bill_type,number,clients").in("congress", [congress, congress - 1]).order("clients", { ascending: false }).limit(50)),
    one(db.from("committee_meetings").select("event_id,chamber,meeting_at,title,meeting_type,status,committee_ids,source_url").lte("meeting_at", now).order("meeting_at", { ascending: false }).limit(50)),
    one(db.from("leadership_roles").select("bioguide_id,chamber,title,start_date,end_date").limit(2000)),
  ]);
  const ids = [...new Set(roles.map((r) => r.bioguide_id))];
  const people = ids.length ? await one(db.from("member_directory").select("bioguide_id,name,party").in("bioguide_id", ids)) : [];
  const lobbyBills = [];
  for (const r of lobbying.slice(0, 5)) {
    lobbyBills.push(...await one(db.from("bills").select(BILL).eq("congress", r.congress).eq("bill_type", r.bill_type).eq("number", r.number)));
  }
  const file = buildLearnExamples({ today, now, congress, laws, onceBills, housePassed, votes, lobbying, meetings, roles, people, lobbyBills });
  const tag = (b) => (b ? `${b.bill_type} ${b.number} (${b.congress}th)` : "none");
  console.log(`read ${laws.length} laws, ${onceBills.length} passed-not-presented bills, ${housePassed.length} House-passed bills, ${votes.length} roll calls`);
  console.log(`law: ${tag(file.law)}; stalled: ${tag(file.stalled)}; voice: ${tag(file.voice)}; lobbying: ${tag(file.lobbying)}`);
  console.log(`votes: ${Object.entries(file.votes).map(([k, v]) => `${k}=${v?.vote_id ?? "none"}`).join(", ")}; meeting: ${file.meeting?.event_id ?? "none"}; leaders: ${file.leaders.length}`);
  if (!file.law && !Object.values(file.votes).some(Boolean)) throw new Error("no law and no roll call found: refusing to write an empty file");
  if (dryRun) { console.log("dry run: nothing written"); return; }
  // "today" changes daily; leave it out of the comparison so the file is committed only when a pick changes.
  const text = `${JSON.stringify(file)}\n`;
  let old = null;
  try { old = readFileSync(OUT, "utf8"); } catch { /* first run */ }
  const strip = (s) => s && JSON.stringify({ ...JSON.parse(s), today: null });
  if (old && strip(old) === strip(text)) { console.log(`${OUT}: unchanged`); return; }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, text);
  console.log(`${OUT}: written (${text.length.toLocaleString()} bytes)`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
