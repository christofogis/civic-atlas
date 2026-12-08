// Full employer lists and company-PAC giving for the /money lookups. Aggregates only: no donor names.
//
//   node scripts/ingest/fec-employers.mjs            # employers, from OpenFEC (paced; resumable)
//   node scripts/ingest/fec-employers.mjs --pac      # committees' gifts, from the FEC bulk files (no API calls)
//   options: --budget N   API calls this run (default 4800: about 5 hours at the pace below)
//            --probe C001055 | --dry-run   (read a member's first page / write nothing)
//
// Employers: for each serving member's principal campaign committee (the chamber they serve in), for the latest
// cycle with money and the one before, every employer total from /schedules/schedule_a/by_employer/ (itemized
// individual contributions, over $200 in a cycle, grouped by the employer text donors wrote), plus the committee's
// total itemized individual contributions (/committee/{id}/totals/) so a total can be read as a share. Entries that
// don't name an employer are not stored. Each committee-cycle's list replaces the last one in one transaction
// (replace_employer_totals), so the job is safe to stop and re-run; a list cut short by the budget is not written.
// Order: never read, then half-read, then the stalest; the latest cycle is re-read after 6 days, the earlier one
// after 75 (lib/employers.js planWork). Needs DATA_GOV_API_KEY; paced like fec-detail.mjs (~950 calls/hour).
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { allCommitteeGifts } from "./fec-pas2.mjs";
import { cyclesFrom, planWork, idsForChamber, employerRows } from "../../lib/employers.js";

const API = "https://api.open.fec.gov/v1";
const PAUSE_MS = 3800;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = args.includes("--dry-run") || args.includes("--probe");   // a probe writes nothing either
const BUDGET = parseInt(arg("--budget") ?? "4800", 10);
const KEY = process.env.DATA_GOV_API_KEY;

let calls = 0, nextStart = 0;
async function getJson(path, params) {
  const url = `${API}${path}?${new URLSearchParams(params)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const at = Math.max(Date.now(), nextStart);
    nextStart = at + PAUSE_MS;
    await sleep(at - Date.now());
    calls++;
    const res = await fetch(url, { headers: { "X-Api-Key": KEY, Accept: "application/json" } });   // the key never goes in the URL or a log line
    if (res.status === 429) { await sleep(120_000); continue; }
    if (res.status === 404) return null;
    if (res.ok) return res.json();
    if (res.status >= 500) { await sleep(10_000); continue; }
    throw new Error(`GET ${path}: HTTP ${res.status}`);
  }
  throw new Error(`GET ${path}: failed after retries`);
}

// Members, FEC totals (which candidate-cycles have money) and what has been read so far.
async function load(db) {
  const seats = await fetchAll(db, "seat_holders", "bioguide_id,chamber");
  const mem = new Map((await fetchAll(db, "members", "bioguide_id,fec_candidate_ids")).map((m) => [m.bioguide_id, m.fec_candidate_ids]));
  const members = seats.map((s) => ({ bioguide_id: s.bioguide_id, chamber: s.chamber, fec_candidate_ids: mem.get(s.bioguide_id) ?? [] }));
  const summaries = await fetchAll(db, "finance_summaries", "fec_candidate_id,cycle,receipts,bioguide_id");
  const serving = new Set(seats.map((s) => s.bioguide_id));
  return { members, summaries: summaries.filter((s) => serving.has(s.bioguide_id)) };
}

async function employers(db) {
  if (!KEY) throw new Error("DATA_GOV_API_KEY must be set");
  const { members, summaries } = await load(db);
  const cycles = cyclesFrom(summaries);
  if (!cycles.length) throw new Error("no cycle with FEC totals on file");
  const rows = await fetchAll(db, "finance_employer_committees", "id,committee_id,cycle,fec_candidate_id,employers_fetched_at");
  const known = new Map(rows.map((r) => [`${r.fec_candidate_id}|${r.cycle}`, { id: r.id, committee_id: r.committee_id, fetched_at: r.employers_fetched_at ? Date.parse(r.employers_fetched_at) : null }]));
  let work = planWork({ members, summaries, known, cycles, now: Date.now() });
  const probe = arg("--probe");
  if (probe) work = work.filter((w) => w.bioguide_id === probe).slice(0, 1);
  console.log(`cycles ${cycles.join(", ")}; ${work.length} committee-cycles to read (${work.filter((w) => w.rank === 0).length} not seen before); budget ${BUDGET} calls`);

  let done = 0, stored = 0, skipped = 0;
  for (const w of work) {
    if (calls >= BUDGET) break;
    // 1. The principal committee and its itemized total, once per candidate-cycle.
    let cc = w.known;
    if (!cc) {
      const found = await getJson(`/candidate/${w.cand}/committees/`, { cycle: w.cycle, designation: "P", per_page: 5 });
      const committee = found?.results?.[0]?.committee_id;
      if (!committee) { skipped++; continue; }
      const t = await getJson(`/committee/${committee}/totals/`, { cycle: w.cycle, per_page: 1 });
      const itemized = t?.results?.[0]?.individual_itemized_contributions;
      if (DRY) { console.log(`dry run: ${w.cand} ${w.cycle} -> ${committee}, itemized individual ${itemized}`); cc = { id: -1, committee_id: committee }; }
      else {
        // One committee can be listed under two candidate IDs; the first one read keeps it (committee_id, cycle is unique).
        const { error } = await db.from("finance_employer_committees").upsert({ committee_id: committee, cycle: w.cycle, fec_candidate_id: w.cand, bioguide_id: w.bioguide_id,
          itemized_individual: itemized == null ? null : Number(itemized) }, { onConflict: "committee_id,cycle", ignoreDuplicates: true });
        if (error) throw new Error(`save committee: ${error.message.slice(0, 200)}`);
        const { data } = await db.from("finance_employer_committees").select("id,fec_candidate_id").eq("committee_id", committee).eq("cycle", w.cycle).single();
        if (data.fec_candidate_id !== w.cand) { skipped++; continue; }
        cc = { id: data.id, committee_id: committee };
      }
    } else {
      // Refresh the itemized total with the list, so the share is computed from the same moment.
      const t = await getJson(`/committee/${cc.committee_id}/totals/`, { cycle: w.cycle, per_page: 1 });
      const itemized = t?.results?.[0]?.individual_itemized_contributions;
      if (!DRY && itemized != null) await db.from("finance_employer_committees").update({ itemized_individual: Number(itemized) }).eq("id", cc.id);
    }

    // 2. Every employer total, by pages of 100, largest first. Not written unless the whole list was read.
    const base = { committee_id: cc.committee_id, cycle: w.cycle, sort: "-total", per_page: 100 };
    const first = await getJson("/schedules/schedule_a/by_employer/", { ...base, page: 1 });
    const pages = first?.pagination?.pages ?? 1;
    if (calls + pages - 1 > BUDGET) { console.log(`  ${w.cand} ${w.cycle}: ${pages} pages don't fit in the budget left; later run`); continue; }
    let results = first?.results ?? [];
    for (let page = 2; page <= pages; page++) results = results.concat((await getJson("/schedules/schedule_a/by_employer/", { ...base, page }))?.results ?? []);
    const list = employerRows(results);
    if (probe) console.log(JSON.stringify({ committee: cc.committee_id, pages, spellings: list.length, top: list.slice(0, 5) }, null, 1));
    if (!DRY) {
      const { error } = await db.rpc("replace_employer_totals", { p_cc: cc.id, p_rows: list });
      if (error) throw new Error(`replace employers: ${error.message.slice(0, 200)}`);
    }
    stored += list.length; done++;
    if (done % 25 === 0) console.log(`  ${done} committee-cycles, ${stored} spellings, ${calls} calls`);
  }
  console.log(`done: ${done} committee-cycles read, ${stored} spellings stored, ${skipped} without a usable committee, ${calls} API calls; ${Math.max(0, work.length - done - skipped)} left for the next run${DRY ? " (dry run: nothing written)" : ""}`);
  return { rows_inserted: stored, rows_updated: 0 };
}

// Company-connected committees' gifts to members' campaign committees, from the bulk files.
async function pacs(db) {
  const { members, summaries } = await load(db);
  const cycles = cyclesFrom(summaries);
  if (!cycles.length) throw new Error("no cycle with FEC totals on file");
  const owner = new Map(members.flatMap((m) => idsForChamber(m.fec_candidate_ids, m.chamber).map((id) => [id, m.bioguide_id])));
  let total = 0;
  for (const cycle of cycles) {
    const cands = [...new Set(summaries.filter((s) => s.cycle === cycle && s.receipts > 0 && owner.has(s.fec_candidate_id)).map((s) => s.fec_candidate_id))];
    const { asOf, gifts, committees } = await allCommitteeGifts(cycle, cands);
    const rows = gifts.map((g) => ({ giver_committee_id: g.giver, cycle, recipient_committee_id: g.recipient, fec_candidate_id: g.cand, bioguide_id: owner.get(g.cand) ?? null,
      total: g.cents / 100, contributions: g.contributions, source_date: asOf }));
    if (DRY) { console.log(`dry run: ${cycle}: ${rows.length} gifts, ${committees.size} committees; first:`, JSON.stringify(rows[0])); continue; }
    await upsertBatches(db, "fec_committees", [...committees.values()].map((c) => ({ ...c, cycle })), "committee_id", 1000);
    await upsertBatches(db, "finance_pac_gifts", rows, "giver_committee_id,cycle,recipient_committee_id", 1000);
    // Drop this cycle's rows that no longer appear (a gift fully refunded since the last run).
    const keep = new Set(rows.map((r) => `${r.giver_committee_id}|${r.recipient_committee_id}`));
    const stale = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("finance_pac_gifts").select("giver_committee_id,recipient_committee_id").eq("cycle", cycle).range(from, from + 999);
      if (error) throw new Error(`read gifts: ${error.message.slice(0, 200)}`);
      stale.push(...data.filter((r) => !keep.has(`${r.giver_committee_id}|${r.recipient_committee_id}`)));
      if (data.length < 1000) break;
    }
    for (const r of stale) await db.from("finance_pac_gifts").delete().eq("cycle", cycle).eq("giver_committee_id", r.giver_committee_id).eq("recipient_committee_id", r.recipient_committee_id);
    console.log(`${cycle}: ${rows.length} gifts stored, ${stale.length} no longer listed removed`);
    total += rows.length;
  }
  return { rows_inserted: total, rows_updated: 0 };
}

const db = getClient({ readOnly: DRY });
const job = args.includes("--pac") ? ["fec-pac-gifts", pacs] : ["fec-employers", employers];
(DRY ? job[1](db) : withRun(db, job[0], () => job[1](db))).catch((err) => { console.error(err.message); process.exit(1); });
