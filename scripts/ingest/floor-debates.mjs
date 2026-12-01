// "What each side said on the floor": for every recorded passage (or adoption) vote on a bill or
// joint/concurrent resolution, find the debate before it in the Congressional Record (GovInfo
// CREC, public domain, no key) and keep one opening statement per party, chosen by the mechanical
// rule in floorRecord.mjs (selectStatements). Statements are stored whole, as printed; the AI
// summaries are written separately by floor-summaries.mjs.
//
// Which debate:
//   House:  the debate on the measure (the granule whose opening cites it and in which the chair
//           says who "will control" the time) on the vote's day or up to 14 days before, back to
//           the day after any earlier passage vote on it in the House; up to the roll call.
//   Senate: every section of the Senate's pages about the measure (heading names it, or its opening
//           cites it) from 30 days before the vote, or the day after an earlier Senate passage
//           vote on it, up to the roll call.
// Sides: Democrats and Republicans always; any other party on the roll call (as the clerk recorded
// it) only when one of its members made a statement in the debate.
//
// Each run handles votes not yet done (and votes whose Record day wasn't published yet), so it
// reads only the Record issues that new votes need. Idempotent.
//
//   node scripts/ingest/floor-debates.mjs                       (new votes)
//   node scripts/ingest/floor-debates.mjs --bills 119-hr-1,119-s-5 --dry-run   (print, write nothing)
//   options: --congress 119, --limit N, --redo, --votes house-119-1-145,...
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { getClient, upsertBatches, withRun } from "./lib.mjs";
import {
  parseMods, htmlToText, blocks, turns, turnText, wordCount, isDebateTitle, citeRe,
  headingNamesMeasure, openingNamesMeasure, controllers, matchController, selectStatements, rollMarker, isPassageQuestion,
  granuleUrls, PARTY_LETTER, substantiveWords,
} from "./floorRecord.mjs";

const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = args.includes("--dry-run");
const REDO = args.includes("--redo");
const EXPLAIN = args.includes("--explain");
const CONGRESS = Number(arg("--congress") ?? 119);
const LIMIT = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
const BILLS = arg("--bills")?.split(",").map((s) => s.trim()).filter(Boolean);
const VOTES = arg("--votes")?.split(",").map((s) => s.trim()).filter(Boolean);
const CACHE = process.env.CREC_CACHE || "/tmp/crec-cache";
const UA = { headers: { "User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)" } };
const TYPES = ["hr", "s", "hjres", "sjres", "hconres", "sconres"];
const HOUSE_DAYS = 14, SENATE_DAYS = 30;
const WAIT_DAYS = 21;        // a vote whose Record day still isn't published after this is marked
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
  MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia",
  WI: "Wisconsin", WY: "Wyoming", DC: "the District of Columbia", PR: "Puerto Rico", GU: "Guam",
  VI: "the Virgin Islands", AS: "American Samoa", MP: "the Northern Mariana Islands",
};

export const easternDay = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts));
export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const textHash = (s) => createHash("sha256").update(String(s), "utf8").digest("hex");

// ---- fetching, with a disk cache (a run reads the same Record days for many votes) ----
mkdirSync(CACHE, { recursive: true });
let fetches = 0;
async function getText(url, file) {
  const path = `${CACHE}/${file}`;
  if (existsSync(path)) { const t = readFileSync(path, "utf8"); return t === "\u0000missing" ? null : t; }
  for (let attempt = 1; ; attempt++) {
    await sleep(120);
    fetches++;
    let res;
    try { res = await fetch(url, UA); } catch (e) { if (attempt >= 4) throw e; await sleep(3000 * attempt); continue; }
    if (res.status === 404) { writeFileSync(path, "\u0000missing"); return null; }
    if (res.status >= 500 || res.status === 429) { if (attempt >= 4) throw new Error(`${url}: HTTP ${res.status}`); await sleep(5000 * attempt); continue; }
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const t = await res.text();
    writeFileSync(path, t);
    return t;
  }
}
const modsCache = new Map();
async function recordDay(day) {
  if (!modsCache.has(day)) {
    const xml = await getText(`https://www.govinfo.gov/metadata/pkg/CREC-${day}/mods.xml`, `CREC-${day}.mods.xml`);
    // A day without an issue returns 404 or an HTML page, not MODS.
    let g = null;
    if (xml && /<mods[\s>]/.test(xml.slice(0, 4000))) { try { g = parseMods(xml); } catch { g = null; } }
    modsCache.set(day, g);
  }
  return modsCache.get(day);
}
const granuleText = async (day, id) => {
  const html = await getText(granuleUrls(day, id).html, `${id}.htm`);
  return html == null ? null : htmlToText(html);
};

const citesMeasure = (g, bill) => g.bills.some((b) => b.congress === bill.congress && b.type === bill.bill_type && b.number === bill.number);
const chamberClass = (chamber) => chamber.toUpperCase();

// Where the roll call is printed: {day, order, offset} or null.
async function findRollCall(v, bill) {
  const day0 = easternDay(v.voted_at);
  for (let k = 0; k <= 2; k++) {
    const day = addDays(day0, -k);
    const gs = await recordDay(day);
    if (!gs) continue;
    for (const g of gs) {
      // The roll call is printed in an article that cites the measure (MODS lists voters there,
      // but not always as direct entries, so every citing article is searched).
      if (g.granuleClass !== chamberClass(v.chamber) || !citesMeasure(g, bill)) continue;
      const t = await granuleText(day, g.id);
      const i = t ? t.search(rollMarker(v.chamber, v.roll_number)) : -1;
      if (i >= 0) return { day, order: g.order, offset: i };
    }
  }
  return null;
}

// The debate's turns for one vote -> {status, items, window, debateGranule, notes}.
export async function debateFor(v, bill, prevDay) {
  const voteDay = easternDay(v.voted_at);
  const cut = await findRollCall(v, bill);
  const notes = [];
  let endDay = cut?.day;
  if (!cut) {
    // Not printed yet (the Record comes out the next morning, sometimes later), or not found.
    const today = new Date().toISOString().slice(0, 10);
    if (addDays(voteDay, 7) >= today) return { status: "waiting", items: [], notes: ["roll call not in the Record yet"] };
    for (let k = 0; k <= 2 && !endDay; k++) if (await recordDay(addDays(voteDay, -k))) endDay = addDays(voteDay, -k);
    if (!endDay) return { status: addDays(voteDay, WAIT_DAYS) < today ? "none" : "waiting", items: [], notes: ["Record for the vote day not published"] };
    notes.push(`roll call not found in the Record; read through ${endDay}`);
  }
  const span = v.chamber === "house" ? HOUSE_DAYS : SENATE_DAYS;
  let startDay = addDays(voteDay, -span);
  if (prevDay && addDays(prevDay, 1) > startDay) startDay = addDays(prevDay, 1);

  // Candidate granules, oldest first.
  const cands = [];
  for (let day = startDay; day <= endDay; day = addDays(day, 1)) {
    const gs = await recordDay(day);
    if (!gs) continue;
    for (const g of gs) {
      if (g.granuleClass !== chamberClass(v.chamber) || !citesMeasure(g, bill) || !isDebateTitle(g.title)) continue;
      if (cut && day === cut.day && g.order > cut.order) continue;
      cands.push({ day, g });
    }
  }
  const cite = citeRe(bill.bill_type, bill.number);
  const parsed = [];
  for (const { day, g } of cands) {
    let t = await granuleText(day, g.id);
    if (t == null) continue;
    if (cut && day === cut.day && g.order === cut.order) t = t.slice(0, cut.offset);
    const bl = blocks(t, g.startPage);
    parsed.push({ day, g, text: t, blocks: bl, turns: turns(bl, g.speakers) });
  }
  const window = { start: parsed[0]?.day ?? startDay, end: endDay };

  if (v.chamber === "house") {
    // The latest granule that opens on this measure and has the chair's "each will control" sentence.
    if (EXPLAIN) for (const p of parsed) console.log(`   cand ${p.day} ${p.g.id} "${p.g.title.slice(0, 60)}" control=${/each\s+will\s+control/.test(p.text)} first: ${p.blocks.filter((b) => b.kind === "para").slice(0, 2).map((b) => b.text.slice(0, 90)).join(" | ")}`);
    const opens = (p) => cite.test(p.blocks.filter((b) => b.kind === "para").slice(0, 8).map((b) => b.text).join(" "));
    const debates = parsed.filter((p) => /each\s+will\s+control/.test(p.text) && opens(p));
    const d = debates.at(-1);
    if (!d) return { status: "none", items: [], window, notes: [...notes, "no House debate with time control found"] };
    // Continuations of the same debate (same title, same day, after it).
    const parts = parsed.filter((p) => p.day === d.day && p.g.order >= d.g.order && (p === d || p.g.title === d.g.title));
    const ctl = controllers(d.text);
    const managers = new Set(ctl.map((c) => matchController(c, d.g.speakers, STATE_NAMES)?.bioguide).filter(Boolean));
    if (ctl.length && managers.size < Math.min(2, ctl.length)) notes.push(`control sentence names ${ctl.map((c) => c.surname).join(", ")}; matched ${managers.size}`);
    const items = parts.flatMap((p) => p.turns.map((turn) => ({ turn, day: p.day, g: p.g, onMeasure: true, controller: managers.has(turn.speaker?.bioguide) })));
    return { status: "found", items, window: { start: d.day, end: d.day }, debateGranule: d.g.id, notes };
  }

  // Senate: turns in sections about the measure.
  const items = [];
  for (const p of parsed) {
    for (const turn of p.turns) {
      const heading = turn.section === 0 ? p.g.title : turn.heading;
      const onMeasure = headingNamesMeasure(heading, bill) || openingNamesMeasure(turnText(turn), bill);
      items.push({ turn, day: p.day, g: p.g, onMeasure, controller: false });
    }
  }
  if (EXPLAIN) {
    for (const it of items) {
      const t = it.turn;
      if (!t.label || t.officer) continue;
      console.log(`   ${it.day} ${it.g.id} [${(t.section === 0 ? it.g.title : t.heading ?? "").slice(0, 40)}] ${t.label} ${t.speaker?.party ?? "?"} on=${it.onMeasure} ${substantiveWords(turnText(t))}w | ${turnText(t).replace(/\s+/g, " ").slice(0, 100)}`);
    }
  }
  return { status: parsed.length ? "found" : "none", items, window, notes: parsed.length ? notes : [...notes, "no Senate pages about the measure in the window"] };
}

async function pagedVotes(db) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("votes").select("vote_id,chamber,congress,session,roll_number,voted_at,question,bill_congress,bill_type,bill_number")
      .eq("congress", CONGRESS).in("bill_type", TYPES).order("voted_at").range(from, from + 999);
    if (error) throw new Error(`read votes: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function sidesFor(db, voteId) {
  const { data, error } = await db.from("vote_position_details").select("party_at_vote").eq("vote_id", voteId).limit(1000);
  if (error) throw new Error(`read positions: ${error.message}`);
  return [...new Set(data.map((r) => PARTY_LETTER[r.party_at_vote] ?? String(r.party_at_vote)[0]))].sort();
}

export function sidesShown(onRoll, picks) {
  return [...new Set(["D", "R", ...onRoll.filter((p) => picks[p])])].sort();
}

export function statementRow(v, bill, side, sel) {
  const { turn, day, g } = sel.item;
  const text = turnText(turn);
  const urls = granuleUrls(day, g.id);
  return {
    vote_id: v.vote_id, party: side, congress: bill.congress, bill_type: bill.bill_type, number: bill.number, chamber: v.chamber,
    bioguide_id: turn.speaker.bioguide, printed_name: turn.label, speaker_name: turn.speaker.name, last_name: turn.speaker.lastName, state: turn.speaker.state,
    record_date: day, granule_id: g.id, granule_title: g.title, page: turn.page ?? g.startPage,
    source_url: urls.details, pdf_url: urls.pdf, text, text_hash: textHash(text), word_count: wordCount(text),
    selected_by: sel.how,
  };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const db = getClient({ readOnly: DRY });
  const work = async () => {
    const all = (await pagedVotes(db)).filter((v) => isPassageQuestion(v.chamber, v.question));
    // The previous passage vote on the same measure in the same chamber bounds the window.
    const prev = new Map();
    const last = new Map();
    for (const v of all) {
      const k = `${v.chamber}|${v.bill_congress}|${v.bill_type}|${v.bill_number}`;
      if (last.has(k)) prev.set(v.vote_id, easternDay(last.get(k).voted_at));
      last.set(k, v);
    }
    let todo = all;
    if (BILLS) {
      const want = new Set(BILLS.map((s) => { const [c, t, n] = s.toLowerCase().split("-"); return `${parseInt(c, 10)}|${t}|${parseInt(n, 10)}`; }));
      todo = todo.filter((v) => want.has(`${v.bill_congress}|${v.bill_type}|${v.bill_number}`));
    }
    if (VOTES) todo = todo.filter((v) => VOTES.includes(v.vote_id));
    const { data: done, error: de } = await db.from("floor_debates").select("vote_id,status");
    if (de && !DRY) throw new Error(`read floor_debates: ${de.message}`);
    const status = new Map((done ?? []).map((r) => [r.vote_id, r.status]));
    if (!REDO) todo = todo.filter((v) => !["found", "none"].includes(status.get(v.vote_id)));
    todo = todo.slice(0, LIMIT);
    console.log(`${all.length} passage votes in the ${CONGRESS}th Congress; ${todo.length} to read`);

    const keys = [...new Set(todo.map((v) => `${v.bill_congress}|${v.bill_type}|${v.bill_number}`))];
    const bills = new Map();
    for (let i = 0; i < keys.length; i += 80) {
      const or = keys.slice(i, i + 80).map((k) => { const [c, t, n] = k.split("|"); return `and(congress.eq.${c},bill_type.eq.${t},number.eq.${n})`; }).join(",");
      const { data, error } = await db.from("bills").select("congress,bill_type,number,title,short_title").or(or);
      if (error) throw new Error(`read bills: ${error.message}`);
      for (const b of data) bills.set(`${b.congress}|${b.bill_type}|${b.number}`, b);
    }

    const tally = { found: 0, none: 0, waiting: 0, statements: 0, missingSides: 0, byHow: {}, unknownTurns: 0, turns: 0 };
    const debateRows = [], stmtRows = [];
    for (const v of todo) {
      const bill = bills.get(`${v.bill_congress}|${v.bill_type}|${v.bill_number}`)
        ?? { congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number, title: null, short_title: null };
      let d;
      try { d = await debateFor(v, bill, prev.get(v.vote_id)); }
      catch (e) { console.log(`${v.vote_id}: ${String(e.message).slice(0, 200)}`); continue; }
      const onRoll = await sidesFor(db, v.vote_id);
      const picks = d.status === "found" ? selectStatements(d.items, onRoll) : {};
      // Shown sides: D and R always (a "no member spoke" line when absent); any other party on the
      // roll call (Independents) only when one of its members made a statement in this debate.
      const sides = sidesShown(onRoll, picks);
      for (const it of d.items) { if (it.onMeasure && !it.turn.officer && it.turn.label) { tally.turns++; if (!it.turn.speaker) tally.unknownTurns++; } }
      tally[d.status]++;
      debateRows.push({
        vote_id: v.vote_id, congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number, chamber: v.chamber,
        vote_date: easternDay(v.voted_at), question: v.question, status: d.status, sides,
        window_start: d.window?.start ?? null, window_end: d.window?.end ?? null, debate_granule: d.debateGranule ?? null,
        notes: d.notes?.length ? d.notes.join("; ") : null, checked_at: new Date().toISOString(),
      });
      const label = `${v.vote_id} ${v.bill_type.toUpperCase()} ${v.bill_number} (${easternDay(v.voted_at)}, "${v.question}")`;
      console.log(`\n${label}: ${d.status}${d.window ? ` ${d.window.start}..${d.window.end}` : ""}${d.debateGranule ? ` ${d.debateGranule}` : ""}${d.notes?.length ? ` [${d.notes.join("; ")}]` : ""}`);
      for (const side of sides) {
        const sel = picks[side];
        if (!sel) { tally.missingSides++; if (d.status === "found") console.log(`  ${side}: no statement by a member of this party`); continue; }
        const row = statementRow(v, bill, side, sel);
        stmtRows.push(row);
        tally.statements++;
        tally.byHow[sel.how] = (tally.byHow[sel.how] ?? 0) + 1;
        console.log(`  ${side}: ${row.printed_name} [${row.bioguide_id} ${sel.item.turn.speaker.party}-${row.state}] ${row.record_date} ${row.granule_id} p.${row.page} by ${sel.how}, ${row.word_count} words (${substantiveWords(row.text)} substantive)`);
        if (DRY) console.log(`     "${row.text.replace(/\s+/g, " ").slice(0, 260)}…"`);
      }
    }
    console.log(`\n${JSON.stringify(tally)}; ${fetches} fetches`);
    // A dry run leaves what it would store in a file, so the summary step can price (or sample) it.
    if (DRY && arg("--out")) writeFileSync(arg("--out"), JSON.stringify({ debates: debateRows, statements: stmtRows }));
    if (!DRY) {
      // Statements for a vote are replaced whole, so a side that no longer qualifies disappears.
      const ids = debateRows.map((r) => r.vote_id);
      for (let i = 0; i < ids.length; i += 100) {
        const { error } = await db.from("floor_statements").delete().in("vote_id", ids.slice(i, i + 100));
        if (error) throw new Error(`clear floor_statements: ${error.message}`);
      }
      await upsertBatches(db, "floor_debates", debateRows, "vote_id", 200);
      await upsertBatches(db, "floor_statements", stmtRows, "vote_id,party", 100);
    }
    return { rows_inserted: stmtRows.length, rows_updated: debateRows.length };
  };
  if (DRY) await work();
  else await withRun(db, "floor-debates", work);
}
