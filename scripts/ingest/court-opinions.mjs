// Supreme Court opinions from supremecourt.gov: each term's opinion list (October Term 2023 to the
// current term), then each listed PDF, read by court_pdftext.py (which fixes the preliminary
// prints' fi/fl ligatures) and courtParse.mjs. Stores the case, the syllabus, the verbatim line of
// who wrote and who joined, each justice's position, and each opinion's text (for the summaries).
//
// A PDF is read again only when the list links a different file (the Court replaces a slip
// opinion with its preliminary print, then the bound volume) or with --all. The site's
// robots.txt asks for one request a second; every request waits that long. Idempotent.
//
//   node scripts/ingest/court-opinions.mjs                 (new and replaced PDFs)
//   options: --terms 2024,2025, --all, --limit N, --dockets 22-451,23-939,
//            --dry-run [--out FILE] (read and print; write nothing)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import {
  courtRoster, sittingOn, parseOpinionList, cleanText, findOpinionLine, parseOpinionLine, positions, voteSplit,
  caseFacts, extractSyllabus, disposition, constitutionRefs, segmentOpinions, perCuriamParsed, perCuriamLine,
} from "./courtParse.mjs";

const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = args.includes("--dry-run");
const ALL = args.includes("--all");
const OUT = arg("--out");
const LIMIT = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
const DOCKETS = arg("--dockets")?.split(",").map((s) => s.trim()).filter(Boolean);
const PYTHON = process.env.PYTHON || "python3";
const BASE = "https://www.supremecourt.gov";
const UA = { "User-Agent": "civic-atlas data refresh (github.com/christofogis/civic-atlas)" };
const FIRST_TERM = 2023;
const sha = (s) => createHash("sha256").update(s).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The current October Term: a term begins the first Monday in October.
export function currentTerm(d = new Date()) {
  return d.getUTCMonth() >= 9 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
}
const TERMS = arg("--terms")
  ? arg("--terms").split(",").map(Number)
  : Array.from({ length: currentTerm() - FIRST_TERM + 1 }, (_, i) => FIRST_TERM + i);

let last = 0;
async function get(url, binary = false) {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await sleep(wait);
  for (let attempt = 1; ; attempt++) {
    last = Date.now();
    try {
      const res = await fetch(url, { headers: UA });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return binary ? Buffer.from(await res.arrayBuffer()) : await res.text();
    } catch (err) {
      if (attempt >= 3) throw new Error(`${url}: ${err.message}`);
      await sleep(5000 * attempt);
    }
  }
}

const dir = mkdtempSync(join(tmpdir(), "court-"));
function pdfText(buf) {
  const inPath = join(dir, "in.pdf"), outPath = join(dir, "out.txt");
  writeFileSync(inPath, buf);
  execFileSync(PYTHON, ["scripts/ingest/court_pdftext.py", inPath, outPath], { stdio: ["ignore", "ignore", "inherit"] });
  return readFileSync(outPath, "utf8");
}

// One case, read from its PDF text. Pure apart from the roster; exported for tests.
export function readCase(row, term, rawText, roster) {
  const text = cleanText(rawText);
  const facts = caseFacts(text.slice(0, 20000));
  const seg = segmentOpinions(text, roster);
  const perCuriam = row.author_initials === "PC" || seg.opinions[0]?.kind === "per_curiam";
  let line = perCuriam ? null : findOpinionLine(text);
  let parsed;
  if (perCuriam) {
    parsed = perCuriamParsed(seg);
    line = perCuriamLine(seg);
  } else if (line) {
    parsed = parseOpinionLine(line, roster);
  } else {
    parsed = { court: { authors: [], joins: [] }, writings: [], noPart: [], noted: [], problems: ["no line naming who wrote and who joined"] };
  }
  const sitting = sittingOn(roster, row.decided);
  const pos = positions(parsed, sitting, { perCuriam });
  const problems = [...pos.problems];
  // Every separate opinion the line names should be in the body (and the reverse), so each
  // summary is of the opinion the page says it is.
  if (!perCuriam && seg.opinions.length) {
    const key = (o) => `${o.kind}:${[...o.authors].sort().join("+")}`;
    const inBody = seg.opinions.filter((o) => o.seq > 1).map(key).sort();
    const inLine = parsed.writings.map(key).sort();
    if (JSON.stringify(inBody) !== JSON.stringify(inLine)) problems.push(`opinions in the line (${inLine.join(", ") || "none"}) differ from headings in the text (${inBody.join(", ") || "none"})`);
  }
  if (!seg.opinions.length) problems.push(...seg.problems);
  const syllabus = extractSyllabus(rawText.replace(/Page\s+Proof\s+Pending\s+Publication/g, " "), perCuriam ? null : line);
  const split = pos.problems.length ? null : voteSplit(pos.positions);
  const kase = {
    term, docket: row.docket, list_number: row.list_number, case_name: row.case_name, decided: row.decided,
    argued: facts.argued, author_initials: row.author_initials, per_curiam: perCuriam, citation: row.citation,
    pdf_url: row.pdf_url, list_summary: row.list_summary, proceeding: facts.proceeding, opinion_line: line || null,
    syllabus, syllabus_hash: syllabus ? sha(syllabus) : null, disposition: syllabus ? disposition(syllabus, perCuriam ? null : line) : null,
    constitution_refs: syllabus ? constitutionRefs(syllabus) : [],
    vote_majority: split?.majority ?? null, vote_dissent: split?.dissent ?? null, vote_partial: split?.partial ?? null,
    parse_status: problems.length ? "review" : "ok", parse_notes: problems.length ? problems : null,
  };
  const opinions = seg.opinions.map((o) => ({
    term, docket: row.docket, seq: o.seq, kind: o.kind, heading: o.heading, authors: o.authors, joined_by: o.joins,
    word_count: o.text.split(/\s+/).filter(Boolean).length, text_hash: sha(o.text),
  }));
  const texts = seg.opinions.map((o) => ({ term, docket: row.docket, seq: o.seq, text: o.text }));
  const posRows = problems.length ? [] : pos.positions.map((p) => ({ term, docket: row.docket, ...p }));
  return { kase, opinions, texts, positions: posRows, problems, segmentProblems: seg.problems };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const roster = courtRoster(JSON.parse(readFileSync("public/data/justices.json", "utf8")));
  const db = DRY ? (() => { try { return getClient({ readOnly: true }); } catch { return null; } })() : getClient();
  const run = async () => {
    const stored = new Map();
    if (db) {
      try {
        for (const r of await fetchAll(db, "court_cases", "term,docket,pdf_url")) stored.set(`${r.term}|${r.docket}`, r.pdf_url);
      } catch (err) { if (!DRY) throw err; }
    }
    const t = { listed: 0, read: 0, ok: 0, review: 0, opinions: 0, skipped: 0 };
    const out = [];
    let rawLast = "";
    for (const term of TERMS) {
      const url = `${BASE}/opinions/slipopinion/${String(term).slice(2)}`;
      const html = await get(url);
      if (!html) { console.log(`${url}: not found`); continue; }
      // One row per docket; if the list shows a docket twice, the later entry (higher number) wins.
      const byDocket = new Map();
      for (const r of parseOpinionList(html, url)) if (!byDocket.has(r.docket) || (r.list_number ?? 0) > (byDocket.get(r.docket).list_number ?? 0)) byDocket.set(r.docket, r);
      const rows = [...byDocket.values()];
      // Guard against the site serving another term's list (seen once, Dec 1, 2026): every decision
      // must fall in the term (October of the term year to the next October).
      const outside = rows.filter((r) => r.decided < `${term}-10-01` || r.decided > `${term + 1}-10-15`);
      if (outside.length > rows.length / 2) { console.log(`${url}: ${outside.length} of ${rows.length} rows are outside OT${term}; skipped this run`); t.skipped += rows.length; continue; }
      console.log(`OT${term}: ${rows.length} opinions listed`);
      t.listed += rows.length;
      for (const row of rows) {
        if (DOCKETS && !DOCKETS.includes(row.docket)) continue;
        if (!ALL && !DOCKETS && stored.get(`${term}|${row.docket}`) === row.pdf_url) { t.skipped++; continue; }
        if (t.read >= LIMIT) break;
        const pdf = await get(row.pdf_url, true);
        if (!pdf) { console.log(`${row.docket}: PDF not found (${row.pdf_url})`); continue; }
        t.read++;
        rawLast = pdfText(pdf);
        const r = readCase(row, term, rawLast, roster);
        r.kase.pdf_hash = createHash("sha256").update(pdf).digest("hex");
        t[r.kase.parse_status]++;
        t.opinions += r.opinions.length;
        const split = r.kase.vote_majority != null ? `${r.kase.vote_majority}–${r.kase.vote_dissent + r.kase.vote_partial}` : "—";
        console.log(`  ${row.docket} ${row.case_name.slice(0, 50)} | ${r.kase.parse_status} ${split} | opinions: ${r.opinions.map((o) => `${o.kind}(${o.authors.join("+") || "PC"}, ${o.word_count}w)`).join(" ")}${r.problems.length ? `\n      problems: ${r.problems.join(" ; ")}` : ""}`);
        if (DRY && args.includes("--dump-review") && r.problems.length) {
          const ct = cleanText(rawLast);
          const i = Math.max(0, ct.search(/delivered the opinion|PER CURIAM|Per Curiam\./));
          const ls = ct.split("\n");
          ls.forEach((l, i) => { if (/concurring in the|in the judgment|judgment\./.test(l) && /Justice|JUSTICE/.test(ls.slice(Math.max(0, i - 2), i + 2).join(" "))) console.log(`      heading? ${JSON.stringify(ls.slice(Math.max(0, i - 2), i + 2))}`); });
          console.log(`      --- text near the line:\n${ct.slice(Math.max(0, i - 400), i + 1600)}\n      --- lines starting with Justice:\n${ct.split("\n").filter((l) => /^\s*(?:THE CHIEF JUSTICE|The Chief Justice|(?:CHIEF )?JUSTICE|(?:Chief )?Justice) /.test(l)).slice(0, 12).join("\n")}`);
        }
        if (DRY && args.includes("--verbose")) {
          const k = r.kase;
          console.log(`      argued ${k.argued} decided ${k.decided} | ${k.proceeding}\n      disposition: ${k.disposition} | refs: ${k.constitution_refs.join(",")}\n      line: ${k.opinion_line}\n      syllabus (${k.syllabus?.length ?? 0} chars): ${(k.syllabus ?? "").slice(0, 300).replace(/\n/g, " / ")} ... ${(k.syllabus ?? "").slice(-300).replace(/\n/g, " / ")}\n      positions: ${r.positions.map((p) => `${p.justice}:${p.position}${p.detail ? `(${p.detail})` : ""}`).join(" ")}`);
        }
        if (DRY) { out.push({ ...r, texts: OUT ? r.texts : undefined }); continue; }
        await upsertBatches(db, "court_cases", [r.kase], "term,docket");
        // Replace the case's positions and opinions (a new PDF can change them). Summaries are kept
        // in their own tables and stop showing when their source hash no longer matches.
        for (const table of ["court_positions", "court_opinions"]) {
          const { error } = await db.from(table).delete().eq("term", term).eq("docket", row.docket);
          if (error) throw new Error(`clear ${table}: ${error.message}`);
        }
        if (r.positions.length) await upsertBatches(db, "court_positions", r.positions, "term,docket,justice");
        if (r.opinions.length) await upsertBatches(db, "court_opinions", r.opinions, "term,docket,seq");
        if (r.texts.length) await upsertBatches(db, "court_opinion_texts", r.texts, "term,docket,seq", 5);
      }
    }
    console.log("done", t);
    if (DRY && OUT) writeFileSync(OUT, JSON.stringify(out));
    return { rows_inserted: t.read, rows_updated: 0 };
  };
  if (DRY) await run();
  else await withRun(db, "court-opinions", run);
}
