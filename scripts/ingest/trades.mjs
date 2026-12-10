// Ingest STOCK Act Periodic Transaction Reports (members' stock trades) from both chambers.
//   House:  https://disclosures-clerk.house.gov/public_disc/financial-pdfs/{year}FD.zip (index)
//           https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/{year}/{DocID}.pdf
//   Senate: https://efdsearch.senate.gov (public-use agreement, then report search and pages)
//
// The Senate's public-use agreement is accepted automatically, as authorized by the project
// owner for Civic Atlas's free, non-commercial public use (5 U.S.C. § 13107).
//
// Needs `pdftotext`, `pdffonts` (poppler-utils) and `unzip` on the PATH.
//
//   node scripts/ingest/trades.mjs                     # new filings since the last run
//   node scripts/ingest/trades.mjs --dry-run --limit 5 # parse a few per chamber, write nothing
//   node scripts/ingest/trades.mjs --chamber house     # one chamber only
//   node scripts/ingest/trades.mjs --full              # same as a normal run (the Senate search always starts at FROM_YEAR; kept for the workflow input)
//
// Filings are immutable (amendments arrive as new filings), so only unseen filing IDs are read.
// Each filing is matched to a member from the index/search row (name, state, date) BEFORE its PDF or page is
// downloaded, so filings from candidates and other non-members cost nothing to re-check. Filings that match nobody
// are recorded in trade_filings_unmatched (so they are counted, not silently dropped) and the count goes in the
// run's note in ingest_runs. A real member whose name fails to match shows up there instead of just missing.
// Coverage starts with the 118th Congress (2023), like the rest of the site. The first runs after the start year
// moved from 2025 to 2023 backfill the older filings newest-first; each chamber stops reading at a time budget and
// the next run carries on (everything saved so far is skipped by `seen`).
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { XMLParser } from "fast-xml-parser";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { parseHousePtrText, parseSenatePtrHtml, isoDate } from "../../lib/ptr.js";

const FROM_YEAR = 2023; // 118th Congress, as for votes, bills and members
// Per chamber, so one chamber's backfill can't starve the other; the workflow's limit is 120 minutes.
const CHAMBER_BUDGET_MS = 50 * 60 * 1000;
const PAUSE_MS = 400;
const UA = "civic-atlas (github.com/christofogis/civic-atlas)";
const HOUSE = "https://disclosures-clerk.house.gov/public_disc";
const SENATE = "https://efdsearch.senate.gov";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
// Surname for matching: drop generational suffixes ("King, Jr.", "Justice II", "Hagerty IV").
const SUFFIX = /[,\s]+(jr|sr|ii|iii|iv|v)\.?$/i;
const surname = (s) => norm(String(s ?? "").replace(SUFFIX, ""));
const lastWord = (s) => norm(String(s ?? "").replace(SUFFIX, "").trim().split(/[\s-]+/).pop());
// "Delaney" matches "McClain Delaney"; "Lujan" matches "Luján".
const sameSurname = (filed, member) => {
  const a = surname(filed), b = surname(member);
  if (!a || !b) return false;
  return a === b || lastWord(filed) === b || a === lastWord(member) || lastWord(filed) === lastWord(member);
};

async function get(url, opts = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await sleep(PAUSE_MS);
    const res = await fetch(url, { ...opts, headers: { "User-Agent": UA, ...(opts.headers ?? {}) } });
    if (res.status === 404) return null;
    if (res.ok) return res;
    if (res.status === 429 || res.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
    throw new Error(`GET ${url.split("?")[0]}: HTTP ${res.status}`);
  }
  throw new Error(`GET ${url.split("?")[0]}: failed after retries`);
}

// ---------- matching filers to members ----------

const addDays = (iso, n) => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

function memberMatcher(members, terms) {
  const byId = new Map(members.map((m) => [m.bioguide_id, m]));
  // A term covers a filing if it was in force on the filing date, or ended within the year
  // before it: members who leave still file reports for trades made while serving.
  const covering = (t, day) => day >= t.start_date && day <= addDays(t.end_date, 365);
  return {
    house(last, stateDst, day) {
      const state = stateDst.slice(0, 2);
      const district = parseInt(stateDst.slice(2), 10);
      const inState = terms.filter((t) => t.chamber === "house" && t.state === state && covering(t, day));
      const named = inState.filter((t) => sameSurname(last, byId.get(t.bioguide_id)?.last_name));
      const exact = named.find((t) => t.district === district || inState.length === 1);
      const ids = [...new Set(named.map((t) => t.bioguide_id))];
      return exact?.bioguide_id ?? (ids.length === 1 ? ids[0] : null);
    },
    senate(first, last, day) {
      const firstN = norm(first).slice(0, 3);
      const named = terms.filter((t) => t.chamber === "senate" && covering(t, day)
        && sameSurname(last, byId.get(t.bioguide_id)?.last_name));
      const ids = [...new Set(named.map((t) => t.bioguide_id))];
      if (ids.length <= 1) return ids[0] ?? null;
      const m = ids.filter((id) => [byId.get(id).first_name, byId.get(id).middle_name, byId.get(id).nickname].some((n) => n && norm(n).startsWith(firstN)));
      return m.length === 1 ? m[0] : null;
    },
  };
}

// ---------- House ----------

async function houseFilings(years, seen) {
  const tmp = mkdtempSync(join(tmpdir(), "ptr-"));
  const parser = new XMLParser({ parseTagValue: false });
  const out = [];
  for (const year of years) {
    const res = await get(`${HOUSE}/financial-pdfs/${year}FD.zip`);
    if (!res) continue;
    const zip = join(tmp, `${year}.zip`);
    writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
    const xml = execFileSync("unzip", ["-p", zip, `${year}FD.xml`], { maxBuffer: 64 * 1024 * 1024 }).toString();
    const rows = [].concat(parser.parse(xml)?.FinancialDisclosure?.Member ?? []);
    for (const r of rows) {
      if (r.FilingType !== "P") continue;
      const id = `house-${r.DocID}`;
      if (seen.has(id)) continue;
      out.push({ id, year, r });
    }
  }
  out.sort((a, b) => (isoDate(b.r.FilingDate) ?? "").localeCompare(isoDate(a.r.FilingDate) ?? ""));
  return { list: out, tmp };
}

const houseUrl = (year, r) => `${HOUSE}/ptr-pdfs/${year}/${r.DocID}.pdf`;
const houseName = (r) => [r.Prefix, r.First, r.Last, r.Suffix].filter(Boolean).join(" ");

async function readHouseFiling({ id, year, r }, tmp) {
  const url = houseUrl(year, r);
  const res = await get(url);
  if (!res) return null;
  const pdf = join(tmp, `${r.DocID}.pdf`);
  writeFileSync(pdf, Buffer.from(await res.arrayBuffer()));
  const fonts = execFileSync("pdffonts", [pdf]).toString().split("\n").slice(2).filter((l) => l.trim()).length;
  const text = fonts ? execFileSync("pdftotext", ["-layout", pdf, "-"], { maxBuffer: 32 * 1024 * 1024 }).toString() : "";
  const scanned = !fonts || !/Filing ID/i.test(text);
  return {
    filing: {
      filing_id: id, chamber: "house",
      filer_name: houseName(r),
      filed_date: isoDate(r.FilingDate), format: scanned ? "scanned" : "electronic",
      is_amendment: /amendment/i.test(text.slice(0, 2000)), source_url: url,
    },
    rows: scanned ? [] : parseHousePtrText(text),
  };
}

// ---------- Senate ----------

async function senateSession() {
  const cookies = new Map();
  const keep = (res) => {
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return res;
  };
  const jar = () => [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  const home = keep(await get(`${SENATE}/search/home/`));
  const token = (await home.text()).match(/name="csrfmiddlewaretoken" value="([^"]+)"/)?.[1];
  if (!token) throw new Error("Senate eFD: no form token on the agreement page");
  // Accepting the agreement answers with a redirect; keep its cookies rather than follow it.
  await sleep(PAUSE_MS);
  const agreed = keep(await fetch(`${SENATE}/search/home/`, {
    method: "POST", redirect: "manual",
    headers: { "User-Agent": UA, Cookie: jar(), Referer: `${SENATE}/search/home/`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ prohibition_agreement: "1", csrfmiddlewaretoken: token }),
  }));
  if (agreed.status >= 400) throw new Error(`Senate eFD: agreement step returned HTTP ${agreed.status}`);
  if (!cookies.get("csrftoken")) throw new Error("Senate eFD: no session token after the agreement step");
  return { jar, csrf: () => cookies.get("csrftoken") };
}

async function senateFilings(session, since, seen) {
  const out = [];
  for (let start = 0; ; start += 100) {
    const res = await get(`${SENATE}/search/report/data/`, {
      method: "POST",
      headers: { Cookie: session.jar(), Referer: `${SENATE}/search/`, "X-CSRFToken": session.csrf(),
        "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        start: String(start), length: "100", report_types: "[11]", filer_types: "[]",
        submitted_start_date: since, submitted_end_date: "", candidate_state: "", senator_state: "",
        office_id: "", first_name: "", last_name: "", csrfmiddlewaretoken: session.csrf(),
      }),
    });
    const page = await res.json();
    for (const [first, last, office, link, date] of page.data ?? []) {
      const href = link.match(/href="([^"]+)"/)?.[1];
      // Sitting and former senators alike (the matcher below applies the same window after a term ends as for the House).
      if (!href || !/Senator/i.test(office)) continue;
      const id = `senate-${href.split("/").filter(Boolean).pop()}`;
      if (!seen.has(id)) out.push({ id, href, first, last, office, title: link.replace(/<[^>]+>/g, ""), date });
    }
    if ((page.data ?? []).length < 100) break;
  }
  return out;
}

const senateName = (f) => f.office.replace(/\s*\((?:Former\s+)?Senator\)\s*/i, "").trim();

async function readSenateFiling(f, session) {
  const url = SENATE + f.href;
  const res = await get(url, { headers: { Cookie: session.jar() } });
  if (!res) return null;
  const html = await res.text();
  const rows = /\/view\/paper\//.test(f.href) ? null : parseSenatePtrHtml(html);
  return {
    filing: {
      filing_id: f.id, chamber: "senate", filer_name: senateName(f),
      filed_date: isoDate(f.date), format: rows ? "electronic" : "scanned",
      is_amendment: /amendment/i.test(f.title), source_url: url,
    },
    rows: rows ?? [],
  };
}

// ---------- run ----------

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const limit = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
  const chambers = arg("--chamber") ? [arg("--chamber")] : ["house", "senate"];

  const db = getClient();
  const run = async () => {
    const seen = dryRun ? new Set() : new Set((await fetchAll(db, "ptr_filings", "filing_id")).map((f) => f.filing_id));
    const known = dryRun ? new Set() : new Set((await fetchAll(db, "trade_filings_unmatched", "filing_id")).map((f) => f.filing_id));
    const match = memberMatcher(
      await fetchAll(db, "members", "bioguide_id,first_name,middle_name,last_name,nickname"),
      await fetchAll(db, "terms", "bioguide_id,chamber,state,district,start_date,end_date"));
    const thisYear = new Date().getUTCFullYear();
    let filings = 0, trades = 0, scanned = 0, left = 0;
    const unmatched = { house: [], senate: [] };
    const saved = [];

    const save = async (read, bioguide) => {
      const rows = read.rows.map((t, i) => ({
        ...t, comment: t.comment ?? null, filing_id: read.filing.filing_id, row_num: i + 1,
        bioguide_id: bioguide, filed_date: read.filing.filed_date,
      }));
      if (dryRun) {
        if (filings < 4) console.log(JSON.stringify({ ...read.filing, bioguide_id: bioguide }), `trades=${rows.length}`, rows[0] ? JSON.stringify(rows[0]) : "");
      } else {
        await upsertBatches(db, "ptr_filings", [{ ...read.filing, bioguide_id: bioguide, transaction_count: rows.length }], "filing_id");
        await upsertBatches(db, "stock_transactions", rows, "filing_id,row_num");
        saved.push(read.filing.filing_id);
      }
      filings++; trades += rows.length; if (read.filing.format === "scanned") scanned++;
    };

    if (chambers.includes("house")) {
      const years = [];
      for (let y = FROM_YEAR; y <= thisYear; y++) years.push(y);
      const { list: all, tmp } = await houseFilings(years, seen);
      // Match from the index row first: only filings that belong to a member are downloaded.
      const todo = [];
      for (const f of all) {
        const filed = isoDate(f.r.FilingDate);
        const bioguide = match.house(f.r.Last, String(f.r.StateDst ?? ""), filed);
        if (bioguide) todo.push({ f, bioguide });
        else unmatched.house.push({ filing_id: f.id, chamber: "house", filer_name: houseName(f.r), filed_date: filed, source_url: houseUrl(f.year, f.r), detail: `${f.r.Last ?? ""}, ${f.r.StateDst ?? ""}` });
      }
      console.log(`House: ${todo.length} new filings to read, ${unmatched.house.length} matched to no member`);
      const stopAt = Date.now() + CHAMBER_BUDGET_MS;
      let done = 0;
      for (const { f, bioguide } of todo.slice(0, limit)) {
        if (Date.now() > stopAt) { left += todo.length - done; console.log("House: time budget reached; the next run carries on"); break; }
        const read = await readHouseFiling(f, tmp);
        if (!read) continue;
        await save(read, bioguide);
        done++;
      }
    }
    if (chambers.includes("senate")) {
      // Always from FROM_YEAR: the search is a few cheap list pages, `seen` skips what is stored, and a filing
      // that matched nobody last time is looked at again (free) in case the members data has caught up.
      const since = `01/01/${FROM_YEAR} 00:00:00`;
      const session = await senateSession();
      const all = await senateFilings(session, since, seen);
      const todo = [];
      for (const f of all) {
        const filed = isoDate(f.date);
        const bioguide = match.senate(f.first, f.last, filed);
        if (bioguide) todo.push({ f, bioguide });
        else unmatched.senate.push({ filing_id: f.id, chamber: "senate", filer_name: senateName(f), filed_date: filed, source_url: SENATE + f.href, detail: `${f.last ?? ""}, ${f.first ?? ""}` });
      }
      console.log(`Senate: ${todo.length} new filings to read since ${since.slice(0, 10)}, ${unmatched.senate.length} matched to no senator`);
      const stopAt = Date.now() + CHAMBER_BUDGET_MS;
      let done = 0;
      for (const { f, bioguide } of todo.slice(0, limit)) {
        if (Date.now() > stopAt) { left += todo.length - done; console.log("Senate: time budget reached; the next run carries on"); break; }
        const read = await readSenateFiling(f, session);
        if (!read) continue;
        await save(read, bioguide);
        done++;
      }
    }

    // Record what matched nobody (new ones only) and clear any that have since been saved against a member.
    const fresh = [...unmatched.house, ...unmatched.senate].filter((u) => !known.has(u.filing_id));
    if (!dryRun) {
      if (fresh.length) await upsertBatches(db, "trade_filings_unmatched", fresh, "filing_id");
      for (let i = 0; i < saved.length; i += 200) {
        const { error } = await db.from("trade_filings_unmatched").delete().in("filing_id", saved.slice(i, i + 200));
        if (error) throw new Error(`clear unmatched: ${error.message}`);
      }
    }
    const note = `unmatched filings (not a current or recent member; includes candidates): house ${unmatched.house.length}, senate ${unmatched.senate.length}, ${fresh.length} newly recorded`
      + (left ? `; ${left} matched filings left for the next run (time budget)` : "");
    console.log(`saved: ${filings} filings (${scanned} scanned, linked only), ${trades} trades`);
    console.log(note);
    const names = [...new Set(unmatched.senate.map((u) => u.filer_name))].slice(0, 15);
    if (names.length) console.log(`senate filers not matched: ${names.join("; ")}`);
    if (dryRun) console.log("dry run: nothing written");
    return { rows_inserted: filings + trades, rows_updated: 0, note };
  };

  if (dryRun) await run();
  else await withRun(db, "trades", run);
}

export { memberMatcher, sameSurname, get, senateSession, norm, HOUSE, SENATE };

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
