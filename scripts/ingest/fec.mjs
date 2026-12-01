// Ingest campaign finance totals per candidate per two-year cycle, from OpenFEC.
// Needs DATA_GOV_API_KEY (sent as a header). Totals only: no contributor names.
//
//   node scripts/ingest/fec.mjs                      # serving members
//   node scripts/ingest/fec.mjs --dry-run --limit 2  # a couple of candidates, prints raw fields
//
// OpenFEC allows about 1,000 calls an hour per key, so calls are paced; a full run of
// ~800 candidate IDs takes about an hour. FEC data changes with filing deadlines, so
// this runs weekly.
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";

const API = "https://api.open.fec.gov/v1";
const FROM_CYCLE = 2022;
const PAUSE_MS = 3800; // ~950 calls/hour
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const money = (v) => (v == null || v === "" ? null : Number(v));

// withLoans: the loans columns exist (migration 20261201000200_finance_loans.sql applied).
export function mapTotals(r, bioguide, { withLoans = false } = {}) {
  return {
    fec_candidate_id: r.candidate_id,
    cycle: r.cycle,
    bioguide_id: bioguide,
    receipts: money(r.receipts),
    disbursements: money(r.disbursements),
    cash_on_hand: money(r.last_cash_on_hand_end_period ?? r.cash_on_hand_end_period),
    debts_owed: money(r.last_debts_owed_by_committee ?? r.debts_owed_by_committee),
    individual_contributions: money(r.individual_contributions),
    pac_contributions: money(r.other_political_committee_contributions),
    party_contributions: money(r.political_party_committee_contributions),
    candidate_self_funding: money(r.candidate_contribution),
    ...(withLoans ? { loans_from_candidate: money(r.loans_made_by_candidate), other_loans: money(r.all_other_loans) } : {}),
    coverage_end_date: r.coverage_end_date ? String(r.coverage_end_date).slice(0, 10) : null,
    source_url: `https://www.fec.gov/data/candidate/${r.candidate_id}/?cycle=${r.cycle}`,
    fetched_at: new Date().toISOString(),
  };
}

async function getJson(url, key) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await sleep(PAUSE_MS);
    const res = await fetch(url, { headers: { "X-Api-Key": key, Accept: "application/json" } });
    if (res.status === 429) { await sleep(120_000); continue; }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GET ${url}: HTTP ${res.status}`);
    return res.json();
  }
  throw new Error(`GET ${url}: still rate limited`);
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const limit = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
  const key = process.env.DATA_GOV_API_KEY;
  if (!key) throw new Error("DATA_GOV_API_KEY must be set");

  const db = getClient();
  const run = async () => {
    const serving = new Set((await fetchAll(db, "seat_holders", "bioguide_id")).map((r) => r.bioguide_id));
    const pairs = (await fetchAll(db, "members", "bioguide_id,fec_candidate_ids"))
      .filter((m) => serving.has(m.bioguide_id))
      .flatMap((m) => m.fec_candidate_ids.map((id) => [id, m.bioguide_id]))
      .slice(0, limit);
    console.log(`candidate IDs to refresh: ${pairs.length}`);
    // Write loans only once their columns exist, so the job keeps working before the migration.
    const withLoans = !(await db.from("finance_summaries").select("loans_from_candidate").limit(1)).error;
    console.log(withLoans ? "loans columns present" : "loans columns not in the database yet: loans not written");

    // Saved every 50 candidates, so a failure late in the hour-long run keeps earlier work.
    let rows = [];
    let n = 0, written = 0;
    const flush = async () => {
      if (!rows.length) return;
      const batch = rows;
      rows = [];
      if (!dryRun) await upsertBatches(db, "finance_summaries", batch, "fec_candidate_id,cycle");
      written += batch.length;
    };
    for (const [id, bioguide] of pairs) {
      // election_full=false: one row per two-year cycle rather than per full Senate term.
      const data = await getJson(`${API}/candidate/${id}/totals/?per_page=100&election_full=false&sort=-cycle`, key);
      const results = (data?.results ?? []).filter((r) => r.cycle >= FROM_CYCLE);
      if (dryRun && n === 0 && results[0]) {
        const expected = ["receipts", "disbursements", "last_cash_on_hand_end_period", "last_debts_owed_by_committee",
          "individual_contributions", "other_political_committee_contributions",
          "political_party_committee_contributions", "candidate_contribution", "coverage_end_date",
          "loans_made_by_candidate", "all_other_loans"];
        const missing = expected.filter((f) => !(f in results[0]));
        console.log(missing.length ? `MISSING expected fields: ${missing.join(", ")}` : "all expected fields present");
      }
      const mapped = results.map((r) => mapTotals(r, bioguide, { withLoans }));
      if (dryRun && n === 0) console.log("sample:", JSON.stringify(mapped[0] ?? null));
      rows.push(...mapped);
      if (++n % 50 === 0) { await flush(); console.log(`  ${n}/${pairs.length}`); }
    }
    await flush();
    console.log(`totals rows: ${written}`);
    if (dryRun) {
      console.log("dry run: nothing written");
      return { rows_inserted: 0, rows_updated: 0 };
    }
    return { rows_inserted: 0, rows_updated: written };
  };

  if (dryRun) await run();
  else await withRun(db, "fec-summaries", run);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
