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
//   options: --congress 119 (default: the current Congress, and the previous one for its first 45 days), --limit N, --redo, --votes house-119-1-145,..., --show-members A000001,...
//
// Speaking-turn index ("Their words and their votes" on member pages): for every passage-type vote
// (the votes above plus conference reports), every member's turns in the same debate that are on the
// measure and pass the same 100-word substance rule: where they are, length and opening words as
// printed (floor_turns; progress in floor_turn_votes). No summaries. Votes already read for
// statements are read again once for the index (from the cache when it's warm).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { getClient, upsertBatches, withRun, fetchAll } from "./lib.mjs";
import { congressOn } from "../../lib/congress.js";
import {
  parseMods, htmlToText, blocks, turns, turnText, wordCount, isDebateTitle, citeRe,
  headingNamesMeasure, openingNamesMeasure, controllers, matchController, selectStatements, rollMarker, isPassageQuestion,
  isPassageType, speakingTurns, turnIndexRow, granuleUrls, PARTY_LETTER, substantiveWords,
} from "./floorRecord.mjs";

const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = args.includes("--dry-run");
const REDO = args.includes("--redo");
const EXPLAIN = args.includes("--explain");
// Default: the Congress in session, plus the one before it for its first READ_BACK_DAYS (votes
// from the last days of a Congress wait for their Record issues into the next one).
const CONGRESS_ARG = arg("--congress");
let CONGRESSES = [];   // set when the job runs (congressesToRead)
const LIMIT = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;
const BILLS = arg("--bills")?.split(",").map((s) => s.trim()).filter(Boolean);
const VOTES = arg("--votes")?.split(",").map((s) => s.trim()).filter(Boolean);
const SHOW = (arg("--show-members") ?? "").split(",").map((s) => s.trim()).filter(Boolean);   // print these members' indexed turns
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

// A Congress's first day (Jan 3 of its first year; 20th Amendment).
export const congressStart = (c) => `${1787 + 2 * Number(c)}-01-03`;
export const READ_BACK_DAYS = 45;
export function congressesToRead(now = new Date(), explicit) {
  if (explicit != null) return [Number(explicit)];
  const cur = congressOn(now);
  const day = easternDay(now);
  return day < addDays(congressStart(cur), READ_BACK_DAYS) ? [cur - 1, cur] : [cur];
}
// The first Record day read for a vote's debate: `span` days before the vote, or the day after an
// earlier vote on the measure in the same chamber, and never before the measure's Congress began
// (a new Congress's H.R. 1 is a different bill; the Record before Jan 3 belongs to the last one).
export function windowStart(voteDay, span, prevDay, congress) {
  let start = addDays(voteDay, -span);
  if (prevDay && addDays(prevDay, 1) > start) start = addDays(prevDay, 1);
  const first = congressStart(congress);
  return start < first ? first : start;
}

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
  const startDay = windowStart(voteDay, span, prevDay, bill.congress);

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
    const items = parts.flatMap((p) => p.turns.map((turn, seq) => ({ turn, seq, day: p.day, g: p.g, onMeasure: true, controller: managers.has(turn.speaker?.bioguide) })));
    return { status: "found", items, window: { start: d.day, end: d.day }, debateGranule: d.g.id, notes };
  }

  // Senate: turns in sections about the measure.
  const items = [];
  for (const p of parsed) {
    for (const [seq, turn] of p.turns.entries()) {
      const heading = turn.section === 0 ? p.g.title : turn.heading;
      const onMeasure = headingNamesMeasure(heading, bill) || openingNamesMeasure(turnText(turn), bill);
      items.push({ turn, seq, day: p.day, g: p.g, onMeasure, controller: false });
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
      .in("congress", CONGRESSES).in("bill_type", TYPES).order("voted_at").order("vote_id").range(from, from + 999);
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

// Counts for the turn index: turns, members, bills, by chamber and party (the Record's letter).
export function turnTallies(turns, turnVotes = []) {
  const count = (f) => { const o = {}; for (const r of turns) { const k = f(r); o[k] = (o[k] ?? 0) + 1; } return o; };
  const membersBy = {};
  for (const r of turns) (membersBy[r.party ?? "?"] ??= new Set()).add(r.bioguide_id);
  return {
    votes: turnVotes.length, votesFound: turnVotes.filter((r) => r.status === "found").length,
    turns: turns.length, members: new Set(turns.map((r) => r.bioguide_id)).size,
    bills: new Set(turns.map((r) => `${r.congress}-${r.bill_type}-${r.number}`)).size,
    byChamber: count((r) => r.chamber), byParty: count((r) => r.party ?? "?"),
    membersByParty: Object.fromEntries(Object.entries(membersBy).map(([k, v]) => [k, v.size])),
  };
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

// Previous vote on the same measure in the same chamber, among `votes` (oldest first).
export function previousDays(votes) {
  const prev = new Map(), last = new Map();
  for (const v of votes) {
    const k = `${v.chamber}|${v.bill_congress}|${v.bill_type}|${v.bill_number}`;
    if (last.has(k)) prev.set(v.vote_id, easternDay(last.get(k).voted_at));
    last.set(k, v);
  }
  return prev;
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  CONGRESSES = congressesToRead(new Date(), CONGRESS_ARG);
  const db = getClient({ readOnly: DRY });
  const work = async () => {
    // Statements (bill pages): passage votes as before. Turn index (member pages): passage-type
    // votes, which adds conference reports. Each set bounds its windows by its own earlier votes, so
    // the statement selection is exactly what it was.
    const wide = (await pagedVotes(db)).filter((v) => isPassageType(v.chamber, v.question));
    const all = wide.filter((v) => isPassageQuestion(v.chamber, v.question));
    const prev = previousDays(all);
    const prevWide = previousDays(wide);
    let pick = (list) => list;
    if (BILLS) {
      const want = new Set(BILLS.map((s) => { const [c, t, n] = s.toLowerCase().split("-"); return `${parseInt(c, 10)}|${t}|${parseInt(n, 10)}`; }));
      const before = pick;
      pick = (list) => before(list).filter((v) => want.has(`${v.bill_congress}|${v.bill_type}|${v.bill_number}`));
    }
    if (VOTES) { const before = pick; pick = (list) => before(list).filter((v) => VOTES.includes(v.vote_id)); }
    // Paged: two Congresses together pass PostgREST's 1,000-row page.
    const { data: done, error: de } = await fetchAll(db, "floor_debates", "vote_id,status").then((data) => ({ data }), (error) => ({ error }));
    if (de && !DRY) throw new Error(`read floor_debates: ${de.message}`);
    const status = new Map((done ?? []).map((r) => [r.vote_id, r.status]));
    // The turn index has its own progress table; until its migration is applied, a write run keeps
    // doing statements only, and a dry run reads every vote for it.
    const tv = await fetchAll(db, "floor_turn_votes", "vote_id,status").then((data) => ({ data }), (error) => ({ error }));
    const turnsReady = !tv.error;
    if (!turnsReady) console.log(`floor_turn_votes not readable (${String(tv.error.message).slice(0, 120)}); ${DRY ? "dry run: indexing every vote" : "turn index skipped"}`);
    const turnStatus = new Map((tv.data ?? []).map((r) => [r.vote_id, r.status]));
    const finished = (st) => ["found", "none"].includes(st);
    const stmtTodo = new Set(pick(all).filter((v) => REDO || !finished(status.get(v.vote_id))).map((v) => v.vote_id));
    const turnTodo = new Set(turnsReady || DRY ? pick(wide).filter((v) => REDO || !finished(turnStatus.get(v.vote_id))).map((v) => v.vote_id) : []);
    const todo = wide.filter((v) => stmtTodo.has(v.vote_id) || turnTodo.has(v.vote_id)).slice(0, LIMIT);
    console.log(`${all.length} passage votes (${wide.length} with conference reports) in Congress ${CONGRESSES.join(" and ")}; ${todo.length} to read (${[...stmtTodo].filter((id) => todo.some((v) => v.vote_id === id)).length} for statements, ${[...turnTodo].filter((id) => todo.some((v) => v.vote_id === id)).length} for the turn index)`);

    const keys = [...new Set(todo.map((v) => `${v.bill_congress}|${v.bill_type}|${v.bill_number}`))];
    const bills = new Map();
    for (let i = 0; i < keys.length; i += 80) {
      const or = keys.slice(i, i + 80).map((k) => { const [c, t, n] = k.split("|"); return `and(congress.eq.${c},bill_type.eq.${t},number.eq.${n})`; }).join(",");
      const { data, error } = await db.from("bills").select("congress,bill_type,number,title,short_title").or(or);
      if (error) throw new Error(`read bills: ${error.message}`);
      for (const b of data) bills.set(`${b.congress}|${b.bill_type}|${b.number}`, b);
    }

    const tally = { found: 0, none: 0, waiting: 0, statements: 0, missingSides: 0, byHow: {}, unknownTurns: 0, turns: 0 };
    const debateRows = [], stmtRows = [], turnRows = [], turnVoteRows = [];
    for (const v of todo) {
      const bill = bills.get(`${v.bill_congress}|${v.bill_type}|${v.bill_number}`)
        ?? { congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number, title: null, short_title: null };
      const forStatements = stmtTodo.has(v.vote_id);
      let d;
      // A passage vote's debate is read with the same window as for its statements; a conference
      // report's with the window among all passage-type votes.
      const narrow = isPassageQuestion(v.chamber, v.question);
      try { d = await debateFor(v, bill, narrow ? prev.get(v.vote_id) : prevWide.get(v.vote_id)); }
      catch (e) { console.log(`${v.vote_id}: ${String(e.message).slice(0, 200)}`); continue; }
      const label = `${v.vote_id} ${v.bill_type.toUpperCase()} ${v.bill_number} (${easternDay(v.voted_at)}, "${v.question}")`;
      console.log(`\n${label}: ${d.status}${d.window ? ` ${d.window.start}..${d.window.end}` : ""}${d.debateGranule ? ` ${d.debateGranule}` : ""}${d.notes?.length ? ` [${d.notes.join("; ")}]` : ""}`);

      if (turnTodo.has(v.vote_id)) {
        const rows = d.status === "found" ? speakingTurns(d.items).map((it) => turnIndexRow(v, bill, it)) : [];
        turnRows.push(...rows);
        turnVoteRows.push({ vote_id: v.vote_id, congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number, chamber: v.chamber,
          vote_date: easternDay(v.voted_at), status: d.status, turns: rows.length, checked_at: new Date().toISOString() });
        console.log(`  turn index: ${rows.length} turns by ${new Set(rows.map((r) => r.bioguide_id)).size} members`);
      }
      if (!forStatements) continue;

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
    // A turn read for two votes (overlapping windows) is stored once.
    const uniqTurns = [...new Map(turnRows.map((r) => [`${r.granule_id}|${r.seq}|${r.congress}|${r.bill_type}|${r.number}`, r])).values()];
    const turnTally = turnTallies(uniqTurns, turnVoteRows);
    console.log(`\n${JSON.stringify(tally)}; ${fetches} fetches`);
    console.log(`turn index: ${JSON.stringify(turnTally)}`);
    if (SHOW.length) {
      for (const id of SHOW) {
        const mine = uniqTurns.filter((r) => r.bioguide_id === id).sort((a, z) => a.record_date.localeCompare(z.record_date));
        console.log(`\n== ${id}: ${mine.length} turns on ${new Set(mine.map((r) => `${r.bill_type}${r.number}`)).size} bills`);
        for (const r of mine) console.log(`  ${r.record_date} ${r.bill_type.toUpperCase()} ${r.number} ${r.printed_name} p.${r.page} ${r.granule_id} #${r.seq} ${r.word_count}w/${r.substantive_words}s | ${r.excerpt.slice(0, 140)}`);
      }
    }
    // A dry run leaves what it would store in a file, so the summary step can price (or sample) it.
    if (DRY && arg("--out")) writeFileSync(arg("--out"), JSON.stringify({ debates: debateRows, statements: stmtRows, turns: uniqTurns, turnVotes: turnVoteRows }));
    if (!DRY) {
      // Statements for a vote are replaced whole, so a side that no longer qualifies disappears.
      const ids = debateRows.map((r) => r.vote_id);
      for (let i = 0; i < ids.length; i += 100) {
        const { error } = await db.from("floor_statements").delete().in("vote_id", ids.slice(i, i + 100));
        if (error) throw new Error(`clear floor_statements: ${error.message}`);
      }
      await upsertBatches(db, "floor_debates", debateRows, "vote_id", 200);
      await upsertBatches(db, "floor_statements", stmtRows, "vote_id,party", 100);
      if (turnsReady && turnVoteRows.length) {
        // Same for the turn index: a vote's turns are replaced whole.
        const tids = turnVoteRows.map((r) => r.vote_id);
        for (let i = 0; i < tids.length; i += 100) {
          const { error } = await db.from("floor_turns").delete().in("vote_id", tids.slice(i, i + 100));
          if (error) throw new Error(`clear floor_turns: ${error.message}`);
        }
        await upsertBatches(db, "floor_turn_votes", turnVoteRows, "vote_id", 200);
        await upsertBatches(db, "floor_turns", uniqTurns, "granule_id,seq,congress,bill_type,number", 200);
      }
    }
    return { rows_inserted: stmtRows.length + uniqTurns.length, rows_updated: debateRows.length + turnVoteRows.length };
  };
  if (DRY) await work();
  else await withRun(db, "floor-debates", work);
}
