// Ingest bills, sponsors, cosponsors and CRS summaries from GovInfo's official Bill Status
// bulk data (the same records Congress.gov is built on). No API key, no rate limit.
//   Listing: https://www.govinfo.gov/bulkdata/json/BILLSTATUS/{congress}/{type}
//   File:    https://www.govinfo.gov/bulkdata/BILLSTATUS/{congress}/{type}/BILLSTATUS-{congress}{type}{n}.xml
//
//   node scripts/ingest/bills.mjs                       # files changed since the last successful run
//   node scripts/ingest/bills.mjs --full                # every file (first load, or to repair)
//   node scripts/ingest/bills.mjs --titles              # every file, writing only bill_titles (one-time backfill)
//   node scripts/ingest/bills.mjs --extras              # every file, writing only CBO estimates, committee reports and related bills
//   node scripts/ingest/bills.mjs --dry-run --limit 3   # list + parse a few, write nothing
//
// Covers the 118th Congress on, the same window as votes.
import { textVersions } from "../../lib/billtext.js";
import { XMLParser } from "fast-xml-parser";
import { keepNewer, PROGRESS_FIELDS } from "../../lib/billprogress.js";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { billProgress } from "../../lib/billprogress.js";
import { titleRows } from "../../lib/billTitles.js";
import { billExtras } from "../../lib/billExtras.js";

const CONGRESSES_FROM = 118;
const TYPES = ["hr", "s", "hjres", "sjres", "hconres", "sconres", "hres", "sres"];
const CONCURRENCY = 6;
const BATCH = 200;
// Committee reports carry no date in Bill Status; the issue date comes from api.congress.gov, a few
// hundred reports per run (five times that in the --extras backfill), paced well under its 5,000 an hour.
const REPORT_DATES_PER_RUN = 600;
const REPORT_DATE_PAUSE_MS = 500;
const LISTING = (c, t) => `https://www.govinfo.gov/bulkdata/json/BILLSTATUS/${c}/${t}`;

const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true });
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const str = (v) => (v == null || v === "" ? null : String(v));
const yn = (v) => String(v).toUpperCase() === "TRUE" || String(v).toUpperCase() === "Y";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function ordinal(n) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
const SLUG = {
  hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution",
  hjres: "house-joint-resolution", sjres: "senate-joint-resolution",
  hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution",
};
export const billPage = (c, t, n) => `https://www.congress.gov/bill/${ordinal(c)}-congress/${SLUG[t]}/${n}`;

// CRS summaries are stored as plain text: strip any markup and collapse whitespace.
export const plain = (html) =>
  html == null ? null : String(html).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim() || null;

export function parseBillStatus(xml) {
  const b = parser.parse(xml)?.billStatus?.bill;
  if (!b) return null;
  const congress = parseInt(b.congress, 10);
  const bill_type = String(b.type ?? b.billType ?? "").toLowerCase();
  const number = parseInt(b.number ?? b.billNumber, 10);
  if (!congress || !TYPES.includes(bill_type) || !number) return null;
  const summaries = list(b.summaries?.summary ?? b.summaries?.billSummaries?.item)
    .sort((a, z) => String(z.updateDate ?? z.actionDate ?? "").localeCompare(String(a.updateDate ?? a.actionDate ?? "")));
  const sponsor = list(b.sponsors?.item)[0];
  // Committees the bill was referred to (and their subcommittees). systemCode "hsag00" is the
  // full committee HSAG; "hsag15" is its subcommittee HSAG15, matching committees.committee_id.
  const committees = new Map();
  const addCommittee = (c) => {
    const code = String(c?.systemCode ?? "").toUpperCase();
    if (!/^[HSJ][A-Z]{3}\d{2}$/.test(code)) return;
    const id = code.endsWith("00") ? code.slice(0, 4) : code;
    const acts = list(c.activities?.item);
    const dates = acts.map((a) => str(a.date)?.slice(0, 10)).filter(Boolean).sort();
    committees.set(id, {
      congress, bill_type, number, committee_id: id,
      first_activity_date: dates[0] ?? null,
      activities: [...new Set(acts.map((a) => str(a.name)).filter(Boolean))],
    });
  };
  for (const c of list(b.committees?.item ?? b.committees?.billCommittees?.item)) {
    addCommittee(c);
    for (const sc of list(c.subcommittees?.item)) addCommittee(sc);
  }
  // Prefer a short title from the latest stage (enacted, then passed, then introduced).
  const titles = list(b.titles?.item);
  const shortTitle = ["as Enacted", "as Passed", "as Reported", "as Introduced", ""]
    .map((stage) => titles.find((t) => String(t.titleType ?? "").startsWith("Short Title") && !/portions/i.test(t.titleType) && String(t.titleType).includes(stage)))
    .find(Boolean);
  const progress = billProgress(list(b.actions?.item), b.laws?.item);
  return {
    versions: textVersions(b.textVersions?.item, { congress, bill_type, number, presented_date: progress.presented_date }),
    bill: {
      congress, bill_type, number,
      title: str(b.title) ?? "(untitled)",
      short_title: str(shortTitle?.title),
      introduced_date: str(b.introducedDate),
      sponsor_bioguide_id: str(sponsor?.bioguideId),
      policy_area: str(b.policyArea?.name),
      latest_action_date: str(b.latestAction?.actionDate),
      latest_action_text: str(b.latestAction?.text),
      // Text sits at summary > text in some files and summary > cdata > text in others.
      crs_summary: plain(summaries[0]?.text ?? summaries[0]?.cdata?.text),
      // Which version the summary describes (#27), as printed: "Introduced in House", with its date.
      crs_summary_action: summaries[0] ? String(summaries[0].actionDesc ?? "").trim() || null : null,
      crs_summary_action_date: summaries[0]?.actionDate ? String(summaries[0].actionDate).slice(0, 10) : null,
      crs_summary_version: summaries[0]?.versionCode != null ? String(summaries[0].versionCode) : null,
      source_url: billPage(congress, bill_type, number),
      ...progress,
    },
    committees: [...committees.values()],
    // CBO cost estimates, committee report citations and related bills, as published (lib/billExtras.js).
    extras: billExtras(b, { congress, bill_type, number }),
    // Every title as published, with acronyms derived by lib/billTitles.js.
    titles: titleRows(titles, { congress, bill_type, number }),
    // One row per person: if someone withdrew and later re-joined, the active entry wins.
    cosponsors: [...list(b.cosponsors?.item).filter((c) => c.bioguideId).reduce((m, c) => {
      const row = {
        congress, bill_type, number,
        bioguide_id: String(c.bioguideId),
        sponsored_date: str(c.sponsorshipDate),
        withdrawn_date: str(c.sponsorshipWithdrawnDate),
        is_original: yn(c.isOriginalCosponsor),
      };
      const prev = m.get(row.bioguide_id);
      if (!prev || (prev.withdrawn_date && !row.withdrawn_date)) m.set(row.bioguide_id, row);
      return m;
    }, new Map()).values()],
  };
}

async function get(url, as = "text") {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { Accept: as === "json" ? "application/json" : "application/xml",
      "User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)" } });
    if (res.status === 404) return null;
    if (res.ok) return as === "json" ? res.json() : res.text();
    if (res.status === 429 || res.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
    throw new Error(`GET ${url}: HTTP ${res.status}`);
  }
  throw new Error(`GET ${url}: failed after retries`);
}

// Files in a listing, with last-modified time. Accepts the listing's known field spellings.
export function listingFiles(json) {
  return list(json?.files).filter((f) => !f.folder && /\.xml$/i.test(f.name ?? f.link ?? "")).map((f) => ({
    url: f.link ?? f.url,
    modified: new Date(f.lastModified ?? f.formattedLastModifiedTime ?? f.lastModifiedTime ?? 0),
  }));
}

async function mapLimit(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

// Issue date of each committee report a bill cites, from api.congress.gov (Bill Status prints the
// citation only). Reports already looked up are skipped, so each is asked for once; a report the API
// has no date for is kept with a null date and not asked again. Needs DATA_GOV_API_KEY, else skipped.
async function fillReportDates(db, cap = REPORT_DATES_PER_RUN) {
  const key = process.env.DATA_GOV_API_KEY;
  if (!key) { console.log("report dates: DATA_GOV_API_KEY not set, skipped"); return; }
  let cited, known;
  try {
    cited = await fetchAll(db, "bill_committee_reports", "report_chamber,report_congress,report_number");
    known = await fetchAll(db, "committee_reports", "chamber,congress,number");
  } catch (e) { console.log(`report dates: skipped (${e.message})`); return; }
  const have = new Set(known.map((r) => `${r.chamber}-${r.congress}-${r.number}`));
  const todo = new Map();
  for (const r of cited) {
    const id = `${r.report_chamber}-${r.report_congress}-${r.report_number}`;
    if (r.report_chamber && r.report_number && !have.has(id)) todo.set(id, r);
  }
  const batch = [...todo.values()].slice(0, cap);
  let found = 0;
  const rows = [];
  for (const r of batch) {
    const url = `https://api.congress.gov/v3/committee-report/${r.report_congress}/${r.report_chamber === "house" ? "hrpt" : "srpt"}/${r.report_number}?format=json&api_key=${key}`;
    await sleep(REPORT_DATE_PAUSE_MS);
    let issue = null, ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      const res = await fetch(url, { headers: { "User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)" } });
      if (res.ok) {
        const rep = (await res.json())?.committeeReports;
        issue = String((Array.isArray(rep) ? rep[0] : rep)?.issueDate ?? "").slice(0, 10) || null;
        ok = true;
      } else if (res.status === 404) ok = true;
      else if (res.status === 429 || res.status >= 500) await sleep(5000 * (attempt + 1));
      else throw new Error(`report dates: HTTP ${res.status}`); // no key or URL in the message
    }
    if (!ok) continue; // try again next run
    if (issue) found++;
    rows.push({ chamber: r.report_chamber, congress: r.report_congress, number: r.report_number, issue_date: issue, checked_at: new Date().toISOString() });
  }
  await upsertBatches(db, "committee_reports", rows, "chamber,congress,number");
  console.log(`report dates: ${rows.length} reports looked up (${found} with a date); ${todo.size - batch.length} still to look up`);
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const limit = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
  // --titles: read every file but write only bill_titles, so the backfill doesn't rewrite the bills
  // tables (a --full pass leaves ~50 MB of dead rows).
  const titlesOnly = args.includes("--titles");
  // --extras: the same for bill_cbo_estimates, bill_committee_reports and bill_related_bills (the
  // backfill after their migration). Logged as its own job, "bill-extras".
  const extrasOnly = args.includes("--extras");

  const db = getClient();
  const run = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const congresses = (await fetchAll(db, "congresses", "number,start_date"))
      .filter((c) => c.number >= CONGRESSES_FROM && c.start_date <= today).map((c) => c.number);

    // Changed since the last successful run (minus a day of overlap), unless --full.
    let since = new Date(0);
    if (!args.includes("--full") && !titlesOnly && !extrasOnly && !dryRun) {
      const { data } = await db.from("ingest_runs").select("started_at").eq("job", "bills")
        .eq("status", "succeeded").order("started_at", { ascending: false }).limit(1);
      if (data?.[0]) since = new Date(new Date(data[0].started_at).getTime() - 86_400_000);
    }

    const todo = [];
    for (const c of congresses) {
      for (const t of TYPES) {
        const json = await get(LISTING(c, t), "json");
        if (dryRun && todo.length === 0) console.log("listing sample:", JSON.stringify(json?.files?.slice(0, 2)));
        todo.push(...listingFiles(json).filter((f) => f.modified > since));
      }
    }
    const work = todo.slice(0, limit);
    console.log(`congresses ${congresses.join(", ")}: ${work.length} bill files to read (since ${since.toISOString().slice(0, 10)})`);

    const known = new Set((await fetchAll(db, "members", "bioguide_id")).map((m) => m.bioguide_id));
    const knownCommittees = new Set((await fetchAll(db, "committees", "committee_id")).map((c) => c.committee_id));
    const unknownCommittees = new Set();
    let referrals = [], versions = [], titles = [], titleKeys = [], titleCount = 0, titlesMissing = false;
    let extraRows = { cbo: [], reports: [], related: [] }, extraKeys = [], extraCount = 0, extrasMissing = false;
    // The three parts go through replace_bill_extras (delete then insert per bill, one call), in small
    // calls since an omnibus lists hundreds of related bills. Until the migration is applied the function
    // is missing: say so once and carry on with the rest.
    const writeExtras = async (keys, rows) => {
      for (let i = 0; i < keys.length && !extrasMissing; i += 50) {
        const k = keys.slice(i, i + 50);
        const want = new Set(k.map((x) => `${x.bill_type}-${x.number}-${x.congress}`));
        const pick = (list) => list.filter((x) => want.has(`${x.bill_type}-${x.number}-${x.congress}`));
        const { data, error } = await db.rpc("replace_bill_extras", { keys: k, cbo: pick(rows.cbo), reports: pick(rows.reports), related: pick(rows.related) });
        if (error && (error.code === "PGRST202" || /replace_bill_extras/.test(error.message ?? ""))) {
          extrasMissing = true;
          console.log("warning: replace_bill_extras not found (bill extras migration not applied); CBO estimates, reports and related bills not written");
        } else if (error) throw new Error(`bill extras: ${error.message}`);
        else extraCount += data ?? 0;
      }
    };
    // Titles go through replace_bill_titles (delete then insert per bill), in small calls since
    // an omnibus can carry hundreds of titles. Until the bill_titles migration is applied the
    // function is missing: say so once and carry on with the rest.
    const writeTitles = async (keys, rows) => {
      for (let i = 0; i < keys.length && !titlesMissing; i += 50) {
        const k = keys.slice(i, i + 50);
        const want = new Set(k.map((x) => `${x.bill_type}-${x.number}-${x.congress}`));
        const r = rows.filter((x) => want.has(`${x.bill_type}-${x.number}-${x.congress}`));
        const { data, error } = await db.rpc("replace_bill_titles", { keys: k, rows: r });
        if (error && (error.code === "PGRST202" || /replace_bill_titles/.test(error.message ?? ""))) {
          titlesMissing = true;
          console.log("warning: replace_bill_titles not found (bill_titles migration not applied); titles not written");
        } else if (error) throw new Error(`bill_titles: ${error.message}`);
        else titleCount += data ?? 0;
      }
    };
    // Bills the hourly job (bill-actions.mjs) may have moved ahead of the bulk files: anything with an
    // action in the last 30 days. keepNewer stops an older file from undoing those updates.
    const recentFrom = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const stored = new Map();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("bills").select(["congress", "bill_type", "number", "latest_action_date", "latest_action_text", ...PROGRESS_FIELDS].join(","))
        .gte("latest_action_date", recentFrom).order("congress").order("bill_type").order("number").range(from, from + 999);
      if (error) throw new Error(`recent bills: ${error.message}`);
      for (const r of data) stored.set(`${r.congress}-${r.bill_type}-${r.number}`, r);
      if (data.length < 1000) break;
    }
    let bills = [], cosponsors = [], billCount = 0, cosponsorCount = 0, unknownPeople = 0, unparsed = 0;
    const flush = async () => {
      if (!bills.length) return;
      const b = bills, c = cosponsors, r = referrals, v = versions, t = titles, tk = titleKeys, ex = extraRows, ek = extraKeys;
      bills = []; cosponsors = []; referrals = []; versions = []; titles = []; titleKeys = [];
      extraRows = { cbo: [], reports: [], related: [] }; extraKeys = [];
      if (dryRun) return;
      if (titlesOnly) { await writeTitles(tk, t); return; }
      if (extrasOnly) { await writeExtras(ek, ex); return; }
      await upsertBatches(db, "bills", b.map((x) => keepNewer(x, stored.get(`${x.congress}-${x.bill_type}-${x.number}`))), "congress,bill_type,number");
      await upsertBatches(db, "bill_cosponsors", c, "congress,bill_type,number,bioguide_id");
      await upsertBatches(db, "bill_committees", r, "congress,bill_type,number,committee_id");
      // full_text is left out so a re-read doesn't reset what bill-text.mjs found.
      await upsertBatches(db, "bill_text_versions", v, "congress,bill_type,number,version_code");
      await writeTitles(tk, t);
      await writeExtras(ek, ex);
    };

    await mapLimit(work, CONCURRENCY, async (f) => {
      const xml = await get(f.url);
      const parsed = xml && parseBillStatus(xml);
      if (!parsed) { unparsed++; return; }
      const { bill } = parsed;
      if (bill.sponsor_bioguide_id && !known.has(bill.sponsor_bioguide_id)) { unknownPeople++; bill.sponsor_bioguide_id = null; }
      const cos = parsed.cosponsors.filter((c) => known.has(c.bioguide_id) || (unknownPeople++, false));
      if (dryRun && billCount < 2) console.log("sample:", JSON.stringify({ ...bill, crs_summary: bill.crs_summary?.slice(0, 120) }), `cosponsors=${cos.length}`, "committees:", JSON.stringify(parsed.committees));
      bills.push(bill);
      titles.push(...parsed.titles);
      titleKeys.push({ congress: bill.congress, bill_type: bill.bill_type, number: bill.number });
      extraKeys.push({ congress: bill.congress, bill_type: bill.bill_type, number: bill.number });
      extraRows.cbo.push(...parsed.extras.cbo); extraRows.reports.push(...parsed.extras.reports); extraRows.related.push(...parsed.extras.related);
      if (dryRun && billCount < 2) console.log("extras:", JSON.stringify({ cbo: parsed.extras.cbo.map((x) => [x.pub_date, x.title.slice(0, 60)]), reports: parsed.extras.reports.map((x) => x.citation), related: parsed.extras.related.length }));
      if (dryRun && billCount < 2) console.log("titles:", JSON.stringify(parsed.titles.map((x) => [x.title_type, x.title.slice(0, 80), x.acronyms])));
      versions.push(...parsed.versions);
      cosponsors.push(...cos);
      referrals.push(...parsed.committees.filter((x) => knownCommittees.has(x.committee_id) || (unknownCommittees.add(x.committee_id), false)));
      billCount++;
      cosponsorCount += cos.length;
      if (bills.length >= BATCH) await flush();
      if (billCount % 2000 === 0) console.log(`  ${billCount}/${work.length}`);
    });
    await flush();

    console.log(`bills: ${billCount}, cosponsorships: ${cosponsorCount}, titles written: ${titleCount}, CBO/report/related rows written: ${extraCount}`);
    if (unknownPeople) console.log(`note: ${unknownPeople} sponsor/cosponsor entries not in members (left before 2023?)`);
    if (unparsed) console.log(`warning: ${unparsed} files could not be parsed`);
    if (unknownCommittees.size) console.log(`note: referrals to committees not in the current committee list (renamed or disbanded): ${[...unknownCommittees].slice(0, 20).join(", ")}`);
    if (dryRun) console.log("dry run: nothing written");
    else if (titlesOnly) console.log("titles pass: only bill_titles written");
    else if (extrasOnly) {
      console.log("extras pass: only CBO estimates, committee reports and related bills written");
      await fillReportDates(db, REPORT_DATES_PER_RUN * 5).catch((e) => console.log(`report dates: stopped (${String(e.message).replace(/api_key=\S+/, "")})`));
    } else {
      const { data: statRows, error: statErr } = await db.rpc("refresh_member_bill_stats");
      if (statErr) throw new Error(`refresh bill stats: ${statErr.message}`);
      console.log(`bipartisan cosponsorship stats refreshed: ${statRows} member rows`);
      const { data: topicRows, error: topicErr } = await db.rpc("refresh_topic_stats");
      if (topicErr) throw new Error(`refresh topic stats: ${topicErr.message}`);
      console.log(`topic stats refreshed: ${topicRows} rows`);
      await fillReportDates(db).catch((e) => console.log(`report dates: stopped (${String(e.message).replace(/api_key=\S+/, "")})`));
    }
    if (extrasOnly) return { rows_inserted: extraCount, rows_updated: 0 };
    return titlesOnly ? { rows_inserted: titleCount, rows_updated: 0 } : { rows_inserted: 0, rows_updated: billCount + cosponsorCount };
  };

  if (dryRun) await run();
  // The titles and extras backfills are logged as their own jobs, so they don't count as a bills run (the
  // daily run reads files changed since the last successful "bills" run).
  else await withRun(db, titlesOnly ? "bill-titles" : extrasOnly ? "bill-extras" : "bills", run);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
