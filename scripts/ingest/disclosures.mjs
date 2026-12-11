// Ingest members' annual financial disclosure reports from both chambers: which reports exist, when each was
// filed, and where the official filing is. Links only: nothing is read from the reports (stage 1; CLAUDE.md, Money).
//   House:  https://disclosures-clerk.house.gov/public_disc/financial-pdfs/{year}FD.zip -> {year}FD.xml
//           FilingType O annual, A amendment, H new filer, T termination (lib/disclosures.js says how each was verified)
//           report PDF: .../financial-pdfs/{Year}/{DocID}.pdf
//   Senate: https://efdsearch.senate.gov search, report_types "[7]" (annual; amendments and terminations are listed there).
//           Same automatic public-use agreement step as trades.mjs (5 U.S.C. § 13107, free and non-commercial).
//
// Matching reuses trades.mjs's matcher, with the same window (a member's term, plus a year after it) for both chambers;
// House matches also need the Clerk's "Hon." prefix or a first name that fits (the index lists staff too).
// Filings that match nobody go to disclosure_filings_unmatched and are counted in the run's note.
//
//   node scripts/ingest/disclosures.mjs                      # new filings since the last run
//   node scripts/ingest/disclosures.mjs --dry-run --limit 5  # list a few matches and every Senate report title seen; write nothing
//   node scripts/ingest/disclosures.mjs --chamber senate     # one chamber only
//
// Needs `unzip` on the PATH. Filings are immutable (amendments are new filings), so seen filing IDs are skipped.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { XMLParser } from "fast-xml-parser";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { isoDate } from "../../lib/ptr.js";
import { FROM_YEAR, houseFilingKind, houseDisclosureUrl, senateReportKind, plausibleHouseMember } from "../../lib/disclosures.js";
import { memberMatcher, get, senateSession, HOUSE, SENATE } from "./trades.mjs";

const houseName = (r) => [r.Prefix, r.First, r.Last, r.Suffix].filter(Boolean).join(" ");
const senateName = (f) => f.office.replace(/\s*\((?:Former\s+)?Senator\)\s*/i, "").trim();

async function houseRows(years) {
  const tmp = mkdtempSync(join(tmpdir(), "fd-"));
  const parser = new XMLParser({ parseTagValue: false });
  const out = [];
  for (const year of years) {
    const res = await get(`${HOUSE}/financial-pdfs/${year}FD.zip`);
    if (!res) continue;
    const zip = join(tmp, `${year}.zip`);
    writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
    const xml = execFileSync("unzip", ["-p", zip, `${year}FD.xml`], { maxBuffer: 128 * 1024 * 1024 }).toString();
    for (const r of [].concat(parser.parse(xml)?.FinancialDisclosure?.Member ?? [])) {
      const k = houseFilingKind(r.FilingType);
      if (!k || !r.DocID) continue;
      out.push({ id: `house-${r.DocID}`, r, k, year: Number(r.Year) || year });
    }
  }
  return out;
}

async function senateRows(session, since) {
  const out = [];
  const titles = new Map(); // every title seen, so a title the parser doesn't know is visible in the log
  for (let start = 0; ; start += 100) {
    const res = await get(`${SENATE}/search/report/data/`, {
      method: "POST",
      headers: { Cookie: session.jar(), Referer: `${SENATE}/search/`, "X-CSRFToken": session.csrf(), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        start: String(start), length: "100", report_types: "[7]", filer_types: "[]",
        submitted_start_date: since, submitted_end_date: "", candidate_state: "", senator_state: "",
        office_id: "", first_name: "", last_name: "", csrfmiddlewaretoken: session.csrf(),
      }),
    });
    const page = await res.json();
    for (const [first, last, office, link, date] of page.data ?? []) {
      const href = link.match(/href="([^"]+)"/)?.[1];
      if (!href || !/Senator/i.test(office)) continue; // sitting and former senators; candidates are not members
      const title = link.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      const shape = title.replace(/\d{4}/g, "####").replace(/Amendment \d+/i, "Amendment #");
      titles.set(shape, (titles.get(shape) ?? 0) + 1);
      const k = senateReportKind(title);
      out.push({ id: `senate-${href.split("/").filter(Boolean).pop()}`, href, first, last, office, title, date, k });
    }
    if ((page.data ?? []).length < 100) break;
  }
  return { rows: out, titles };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const limit = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
  const chambers = arg("--chamber") ? [arg("--chamber")] : ["house", "senate"];

  const db = getClient({ readOnly: dryRun });
  const run = async () => {
    const seen = dryRun ? new Set() : new Set((await fetchAll(db, "annual_disclosures", "filing_id")).map((f) => f.filing_id));
    const known = dryRun ? new Set() : new Set((await fetchAll(db, "disclosure_filings_unmatched", "filing_id")).map((f) => f.filing_id));
    const members = await fetchAll(db, "members", "bioguide_id,first_name,middle_name,last_name,nickname");
    const byId = new Map(members.map((m) => [m.bioguide_id, m]));
    const match = memberMatcher(members, await fetchAll(db, "terms", "bioguide_id,chamber,state,district,start_date,end_date"));
    const thisYear = new Date().getUTCFullYear();
    const matched = [], unmatched = [];
    let senateTitles = new Map(), skippedSenate = 0, skippedHouseGuard = 0;

    if (chambers.includes("house")) {
      const years = [];
      for (let y = FROM_YEAR; y <= thisYear; y++) years.push(y);
      for (const { id, r, k, year } of await houseRows(years)) {
        if (seen.has(id)) continue;
        const filed = isoDate(r.FilingDate);
        if (!filed) continue;
        const stateDst = String(r.StateDst ?? "");
        const bioguide = match.house(r.Last, stateDst, filed);
        const ok = bioguide && plausibleHouseMember({ prefix: r.Prefix, first: r.First }, byId.get(bioguide));
        if (bioguide && !ok) skippedHouseGuard++;
        const base = { filing_id: id, chamber: "house", filer_name: houseName(r), report_year: year, filing_kind: k.kind, filed_date: filed, source_url: houseDisclosureUrl(year, r.DocID) };
        if (ok) matched.push({ ...base, bioguide_id: bioguide, type_code: k.code, type_printed: k.printed });
        else unmatched.push({ ...base, detail: `${r.Last ?? ""}, ${r.First ?? ""}, ${stateDst}${bioguide ? " (name check failed)" : ""}` });
      }
    }
    if (chambers.includes("senate")) {
      const session = await senateSession();
      const { rows, titles } = await senateRows(session, `01/01/${FROM_YEAR} 00:00:00`);
      senateTitles = titles;
      for (const f of rows) {
        if (seen.has(f.id)) continue;
        if (!f.k) { skippedSenate++; continue; } // not annual / amendment / new filer / termination
        const filed = isoDate(f.date);
        if (!filed) continue;
        const bioguide = match.senate(f.first, f.last, filed);
        const base = { filing_id: f.id, chamber: "senate", filer_name: senateName(f), report_year: f.k.year, filing_kind: f.k.kind, filed_date: filed, source_url: SENATE + f.href };
        if (bioguide) matched.push({ ...base, bioguide_id: bioguide, type_code: null, type_printed: f.k.printed });
        else unmatched.push({ ...base, detail: `${f.last ?? ""}, ${f.first ?? ""}` });
      }
    }

    // The House index can list one filing twice (e.g. in two years' files); one row per filing_id, or the
    // upsert fails with "cannot affect row a second time".
    const once = (rows) => [...new Map(rows.map((r) => [r.filing_id, r])).values()];
    const dupes = matched.length - once(matched).length;
    matched.splice(0, matched.length, ...once(matched));
    unmatched.splice(0, unmatched.length, ...once(unmatched));
    const todo = matched.slice(0, limit);
    const byChamber = (rows, c) => rows.filter((x) => x.chamber === c).length;
    const note = `new filings matched: house ${byChamber(matched, "house")}, senate ${byChamber(matched, "senate")}; unmatched (staff, candidates, past the one-year window): house ${byChamber(unmatched, "house")}, senate ${byChamber(unmatched, "senate")}`
      + (skippedHouseGuard ? `; ${skippedHouseGuard} House name matches rejected by the prefix/first-name check` : "")
      + (skippedSenate ? `; ${skippedSenate} Senate rows with an unrecognized title not stored` : "")
      + (dupes ? `; ${dupes} filings listed twice, stored once` : "");
    console.log(note);
    if (senateTitles.size) console.log(`senate report titles seen: ${[...senateTitles].map(([t, n]) => `${t} (${n})`).join("; ")}`);
    if (dryRun) {
      for (const m of todo.slice(0, Math.min(limit, 8))) console.log(JSON.stringify(m));
      console.log("dry run: nothing written");
      return { rows_inserted: 0, rows_updated: 0, note };
    }
    if (todo.length) await upsertBatches(db, "annual_disclosures", todo, "filing_id");
    const fresh = unmatched.filter((u) => !known.has(u.filing_id));
    if (fresh.length) await upsertBatches(db, "disclosure_filings_unmatched", fresh, "filing_id");
    const saved = todo.map((m) => m.filing_id);
    for (let i = 0; i < saved.length; i += 200) {
      const { error } = await db.from("disclosure_filings_unmatched").delete().in("filing_id", saved.slice(i, i + 200));
      if (error) throw new Error(`clear unmatched: ${error.message}`);
    }
    return { rows_inserted: todo.length, rows_updated: 0, note };
  };

  if (dryRun) await run();
  else await withRun(db, "disclosures", run);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
