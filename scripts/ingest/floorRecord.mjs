// Reading floor debates in the Congressional Record (GovInfo CREC collection), and the mechanical
// rule that picks one opening statement per party for a debate. Pure functions only (no network),
// so the rule can be tested; scripts/ingest/floor-debates.mjs fetches and stores.
//
// Source structure (checked Nov 30, 2026 with scripts/probe/crec1.py and crec2.py):
// - One package per Record day: https://www.govinfo.gov/metadata/pkg/CREC-YYYY-MM-DD/mods.xml lists
//   every granule (article) with its class (HOUSE, SENATE, EXTENSIONS, DAILYDIGEST), pages, the bills
//   it cites (with a context: TITLE, HEADERLINE, FIRSTPARAGRAPH or OTHER) and its members, each with
//   a role (SPEAKING, VOTED YES, ...), bioguide ID, party letter, state and the name as printed
//   ("Mr. BOYLE of Pennsylvania").
// - The bill contexts are not dependable on their own: the House debate on H.R. 1 (May 21, 2025) is
//   tagged FIRSTPARAGRAPH, not HEADERLINE, and the Senate debate on S.J. Res. 13 (May 7, 2025) sits
//   in a "LEGISLATIVE SESSION" granule tagged OTHER. So the text decides what is about the bill.
// - The SPEAKING list is dependable for who spoke: every turn in the text starts with the name as
//   printed, which matches one SPEAKING entry. A turn whose name has no entry is kept as unknown and
//   never selected.
// - Granule text: https://www.govinfo.gov/content/pkg/CREC-YYYY-MM-DD/html/<granule>.htm, plain
//   preformatted text. A paragraph starts with two spaces; headings are centered; "[[Page H2236]]"
//   marks a new page; "{time} 1415" marks the time.
import { XMLParser } from "fast-xml-parser";
import { excerpt } from "../../lib/wordsVotes.js";

const parser = new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, trimValues: true, removeNSPrefix: true,
  isArray: (name) => ["relatedItem", "bill", "congMember", "name"].includes(name),
});
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const txt = (v) => (v == null ? null : typeof v === "object" ? (v["#text"] ?? null) : String(v));

export const PARTY_NAME = { D: "Democrat", R: "Republican", I: "Independent", L: "Libertarian" };
export const PARTY_LETTER = { Democrat: "D", Republican: "R", Independent: "I", Libertarian: "L" };

// Granules that are not floor debate even when they cite the bill (lists, notices, texts, rules).
const NOT_DEBATE = /^(REPORT ON RESOLUTION|PROVIDING FOR (THE )?CONSIDERATION|MOTION TO RECONSIDER ON HOUSE RESOLUTION|REPORTS OF COMMITTEES|ADDITIONAL (CO)?SPONSORS|ADDITIONAL STATEMENTS|ADDITIONAL COSPONSORS|AMENDMENTS SUBMITTED|TEXT OF AMENDMENTS|TEXT OF SENATE AMENDMENT|STATEMENTS ON INTRODUCED|SUBMITTED RESOLUTIONS|SUBMISSION OF CONCURRENT|INTRODUCTION OF BILLS|INTRODUCED BILLS|PUBLIC BILLS AND RESOLUTIONS|MEASURES |MESSAGE[S]? FROM THE|ENROLLED BILL|ORDERS? FOR |ORDER OF PROCEDURE|ORDER OF BUSINESS|UNANIMOUS CONSENT|CLOTURE MOTION|VOTE EXPLANATION|PERSONAL EXPLANATION|EXECUTIVE CALENDAR|EXECUTIVE AND OTHER COMMUNICATIONS|EXECUTIVE COMMUNICATIONS|PETITIONS AND MEMORIALS|AUTHORITY FOR COMMITTEES|PRIVILEGES OF THE FLOOR|ANNOUNCEMENT BY THE|COMMUNICATION FROM|CONGRESSIONAL EARMARKS|SENATE COMMITTEE MEETINGS|DAILY DIGEST|CONSTITUTIONAL AUTHORITY|CHANGE OF VOTE|NOTICE OF)/i;
export const isDebateTitle = (title) => !NOT_DEBATE.test(String(title ?? "").trim());

// The package MODS of one Record day -> its granules in page order.
export function parseMods(xml) {
  const doc = parser.parse(xml);
  const root = doc.mods ?? doc.modsCollection?.mods;
  if (!root) return null;
  const out = [];
  list(root.relatedItem).forEach((it, order) => {
    // Some granules carry their metadata in more than one <extension>: merge them.
    const exts = list(it.extension).filter((e) => e && typeof e === "object");
    if (!exts.length) return;
    const ext = {};
    for (const e of exts) for (const [k, val] of Object.entries(e)) ext[k] = k in ext ? [...list(ext[k]), ...list(val)] : val;
    if (Array.isArray(ext.accessId)) ext.accessId = ext.accessId[0];
    if (Array.isArray(ext.granuleClass)) ext.granuleClass = ext.granuleClass[0];
    const id = txt(ext.accessId);
    if (!id) return;
    const extent = it.part?.extent;
    const speakers = [];
    let votes = 0;
    for (const cm of list(ext.congMember)) {
      if (cm["@role"] !== "SPEAKING") { votes++; continue; }
      const names = Object.fromEntries(list(cm.name).map((n) => [n["@type"], txt(n)]));
      speakers.push({ printed: names.parsed ?? null, bioguide: cm["@bioGuideId"] ?? null, party: cm["@party"] ?? null,
        state: cm["@state"] ?? null, chamber: cm["@chamber"] ?? null, name: names["authority-fnf"] ?? null,
        lastName: names["authority-lnf"] ? names["authority-lnf"].split(",")[0].trim() : null });
    }
    out.push({
      order, id, title: txt(it.titleInfo?.title) ?? "", granuleClass: txt(ext.granuleClass) ?? "",
      startPage: txt(extent?.start), endPage: txt(extent?.end),
      bills: list(ext.bill).map((b) => ({ congress: Number(b["@congress"]), type: String(b["@type"] ?? "").toLowerCase(), number: Number(b["@number"]), context: b["@context"] })),
      speakers, hasVotes: votes > 0,
    });
  });
  return out;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function htmlToText(html) {
  const s = String(html ?? "");
  const pre = s.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  return (pre ? pre[1] : s).replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENTITIES[e.toLowerCase()] ?? m))
    .replace(/\r/g, "");
}

// Text -> blocks: {kind: "heading"|"para", text, page}. Wrapped lines are joined; page and time
// markers are dropped (the page is kept on each block).
export function blocks(text, startPage = null) {
  const out = [];
  let page = startPage, cur = null, prevBlank = true, headingOpen = false;
  const flush = () => { if (cur) { cur.text = cur.text.replace(/\s+/g, " ").trim(); if (cur.text) out.push(cur); } cur = null; };
  for (const raw of String(text).split("\n")) {
    const pm = raw.match(/\[\[Page ([A-Z]?\d+)\]\]/);
    if (pm) { page = pm[1]; const rest = raw.replace(/\[\[Page [A-Z]?\d+\]\]/, ""); if (!rest.trim()) continue; }
    let line = raw.replace(/\[\[Page [A-Z]?\d+\]\]/, "").replace(/\{time\}\s*\d{3,4}/g, "");
    if (!line.trim()) { prevBlank = true; headingOpen = false; if (cur?.kind === "heading") flush(); continue; }
    const indent = line.match(/^ */)[0].length;
    if (/^_{4,}$/.test(line.trim())) { flush(); prevBlank = false; continue; }
    if (indent >= 10 && (prevBlank || headingOpen)) {
      if (!headingOpen) { flush(); cur = { kind: "heading", text: "", page }; headingOpen = true; }
      cur.text += " " + line.trim();
    } else if (indent >= 2) {
      flush(); headingOpen = false;
      cur = { kind: "para", text: line.trim(), page, quote: indent >= 5 };
    } else {
      headingOpen = false;
      if (!cur || cur.kind === "heading") { flush(); cur = { kind: "para", text: "", page }; }
      cur.text += " " + line.trim();
    }
    prevBlank = false;
  }
  flush();
  return out.filter((b) => !(b.kind === "para" && /^Congressional Record,? Volume|^\[Congressional Record|^\[Pages? [A-Z]?\d|^From the Congressional Record Online|^\[(House|Senate|Extensions of Remarks|Daily Digest)\]$/.test(b.text)));
}

// Presiding officers and clerks: "The SPEAKER pro tempore (Mr. Simpson).", "The PRESIDING OFFICER."
const OFFICER = /^(The (?:[A-Z][a-z]+ )?[A-Z]{3,}(?: [A-Z]{2,})*(?: pro tempore)?(?: \([^)]{0,60}\))?)\.\s/;
// The Record's own narration between turns ("The Clerk read the title of the bill.", "The text of the
// bill is as follows:"): it ends the turn before it, so a bill's text is never part of a statement.
const NARRATION = /^(The (?:Clerk|clerk|legislative clerk|assistant legislative clerk|senior assistant legislative clerk|bill clerk|Acting CHAIR|Chair announced) |The text of the (?:bill|joint resolution|concurrent resolution|resolution|amendment|motion|Senate amendment|House amendment)s? (?:is|are|was) as follows|The (?:question|vote) was taken|The yeas and nays were ordered|The result was announced|There was no objection|A motion to reconsider was laid on the table|The SPEAKER pro tempore announced)/;
// Any member-like turn start, so a name missing from the MODS still ends the turn before it.
const MEMBERISH = /^((?:Mr|Ms|Mrs|Miss)\. (?:[A-Z][a-z]{0,2})?[A-Z][A-Z'\-]+(?: [A-Z][A-Z'\-]+)*(?: of [A-Z][a-z]+(?: [A-Z][a-z]+)*)?)\.\s/;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Blocks -> turns: {label, speaker (MODS entry or null), officer, paras: [text], page, heading}.
// `heading` is the latest heading before the turn (its section). Text before the first turn is
// kept as a turn with label null.
export function turns(blockList, speakers = []) {
  const printed = speakers.filter((s) => s.printed).sort((a, z) => z.printed.length - a.printed.length);
  const known = printed.length ? new RegExp(`^(${printed.map((s) => escapeRe(s.printed)).join("|")})\\.\\s`) : null;
  const out = [];
  let heading = null, cur = null, section = 0;
  for (const b of blockList) {
    if (b.kind === "heading") section++;
    // A heading starts a new section for the turns after it; untagged paragraphs after a heading
    // (an inserted document's own headings) stay with the turn they belong to.
    if (b.kind === "heading") { heading = b.text; continue; }
    let m, speaker = null, officer = false, label = null;
    if (known && (m = b.text.match(known))) { label = m[1]; speaker = printed.find((s) => s.printed === label); }
    else if ((m = b.text.match(OFFICER))) { label = m[1]; officer = true; }
    else if (NARRATION.test(b.text)) { m = [""]; label = "(Record)"; officer = true; }
    else if ((m = b.text.match(MEMBERISH))) { label = m[1]; }
    if (label) {
      cur = { label, speaker, officer, paras: [b.text.slice(m[0].length).trim()], page: b.page, heading, section };
      out.push(cur);
    } else if (cur) {
      cur.paras.push(b.text);
    } else {
      cur = { label: null, speaker: null, officer: false, paras: [b.text], page: b.page, heading, section };
      out.push(cur);
    }
  }
  return out;
}

// The opening text of each section (by index, 0 = before the first heading), for telling what a
// section is about.
export function sectionStarts(blockList, chars = 1200) {
  const out = [""];
  for (const b of blockList) {
    if (b.kind === "heading") { out.push(""); continue; }
    const i = out.length - 1;
    if (out[i].length < chars) out[i] = (out[i] + " " + b.text).slice(0, chars);
  }
  return out;
}

export const turnText = (t) => t.paras.join("\n\n");
export const wordCount = (s) => String(s).split(/\s+/).filter(Boolean).length;

// The Record's citation of a measure: "H.R. 1", "S. 5", "H.J. Res. 35", "S. Con. Res. 7".
const CITE = { hr: "H\\.\\s?R\\.", s: "S\\.", hjres: "H\\.\\s?J\\.\\s?Res\\.", sjres: "S\\.\\s?J\\.\\s?Res\\.", hconres: "H\\.\\s?Con\\.\\s?Res\\.", sconres: "S\\.\\s?Con\\.\\s?Res\\." };
export const citeRe = (type, number) => new RegExp(`(?<![A-Za-z.])${CITE[type]}\\s*${number}(?!\\d)`, "i");

// Names a heading may use for the measure: its citation, official title and short title, in capitals,
// without "of 2025" or a trailing period.
const norm = (s) => String(s ?? "").toUpperCase().replace(/[‘’`']/g, "'").replace(/\s+OF \d{4}\b/, "").replace(/[^A-Z0-9' .]/g, " ").replace(/\s+/g, " ").trim();
export function measureNames(bill) {
  return [bill.title, bill.short_title].filter((t) => t && t.length <= 120).map(norm).filter((t) => t.length >= 6);
}
// A heading names the measure: by citation, or by one of its titles or a run of whole words
// from one (the Record's editors head a section "Rescissions" for the Rescissions Act of 2025),
// ignoring "--Resumed", "--Motion to Proceed", "(Executive Session)".
export function headingNamesMeasure(heading, bill) {
  if (!heading) return false;
  if (citeRe(bill.bill_type, bill.number).test(heading)) return true;
  const h = norm(String(heading).split(/--|\(/)[0]);
  return h.replace(/[^A-Z]/g, "").length >= 8 && measureNames(bill).some((n) => ` ${n} `.includes(` ${h} `));
}
// The opening of a turn cites the measure or names it by a title.
export function openingNamesMeasure(text, bill, chars = 600) {
  const head = String(text).slice(0, chars);
  if (citeRe(bill.bill_type, bill.number).test(head)) return true;
  const h = ` ${norm(head)} `;
  return measureNames(bill).some((n) => n.length >= 8 && h.includes(` ${n} `));
}

// Statement checks. A turn counts as a statement when, after the form of address and the
// time-keeping and procedural sentences are set aside, at least MIN_WORDS words remain.
export const MIN_WORDS = 100;
const ADDRESS = /^(?:(?:Mr\.|Madam|Madame) (?:Speaker|President|Chair|Chairman|Chairwoman)(?: pro tempore)?[,.]\s*)/;
const PROCEDURAL = /^(I ask unanimous consent|I further ask|Further, |I move\b|I send\b|I suggest the absence|I announce\b|I make a point of order|I raise a point of order|I call up\b|I demand\b|I ask for the yeas|I object\b|Reserving the right to object|I withdraw my reservation|I yield\b|I reserve\b|Had I been present|I was (?:necessarily|unavoidably) absent|On that I demand|I have a motion|Pursuant to\b|The following Senators? (?:is|are) necessarily absent|Parliamentary inquiry|May I inquire|I ask to speak|I ask that\b|I note the absence|I notice the absence|I rise to (?:claim|offer)|I claim the time)/i;
// Sentences, without splitting after abbreviations ("H.J. Res. 61", "a.m.", "Mr.", "No.").
const ABBREV = /(?:\b[A-Z]\.|\b(?:Res|Con|Mr|Mrs|Ms|Dr|No|Nos|St|Jr|Sr|Inc|Co|Corp|Gen|Sec|Rep|Sen|Hon|Amdt|U\.S|a\.m|p\.m|v|vs|etc|Pub|Stat|Cong|Rec)\.)$/;
export function sentences(paragraph) {
  const out = [];
  for (const piece of String(paragraph).split(/(?<=[.?!])\s+(?=[A-Z"'(])/)) {
    if (out.length && ABBREV.test(out[out.length - 1])) out[out.length - 1] += " " + piece;
    else out.push(piece);
  }
  return out;
}
// A roll call printed inside a turn (a vote announcement), never a statement.
const TALLY = /(?:result was announced|yeas and nays resulted)--yeas \d+/i;
export function substantiveWords(text) {
  if (TALLY.test(text)) return 0;
  const sentences_ = String(text).split(/\n\n/).flatMap((p) => sentences(p.replace(ADDRESS, "")));
  let words = 0;
  for (let s of sentences_) {
    s = s.replace(ADDRESS, "").trim();
    if (!s || PROCEDURAL.test(s)) continue;
    words += wordCount(s);
  }
  return words;
}
export const isStatement = (t) => !!t.speaker?.bioguide && !t.officer && substantiveWords(turnText(t)) >= MIN_WORDS;

// House: the members named in the first "each will control" sentence of the debate, e.g.
// "the gentleman from Texas (Mr. Arrington) and the gentleman from Pennsylvania (Mr. Boyle) each
// will control 30 minutes." -> [{honorific, surname, stateName}].
export function controllers(text) {
  const i = String(text).search(/each\s+will\s+control/);
  if (i < 0) return [];
  const before = String(text).slice(Math.max(0, i - 400), i).replace(/\s+/g, " ");
  const sentence = before.split(/(?<=minutes\.|remaining\.|expired\.|objection\.)\s/).pop();
  return [...sentence.matchAll(/(?:gentleman|gentlewoman|Delegate|Resident Commissioner) from ([A-Z][A-Za-z. ]+?) \((Mr|Ms|Mrs|Miss)\. ([^)]+?)\)/g)]
    .map((m) => ({ stateName: m[1].trim(), honorific: m[2], surname: m[3].trim() }));
}

const surnameOf = (printed) => String(printed).replace(/^(?:Mr|Ms|Mrs|Miss)\.\s+/, "").replace(/\s+of\s+.*$/, "").toUpperCase();
// A controller -> the MODS speaker with that surname (and state, when two share it).
export function matchController(c, speakers, stateNames = {}) {
  const want = c.surname.toUpperCase();
  const hits = speakers.filter((s) => s.printed && surnameOf(s.printed) === want);
  if (hits.length <= 1) return hits[0] ?? null;
  const byState = hits.filter((s) => (stateNames[s.state] ?? s.state) === c.stateName);
  return byState.length === 1 ? byState[0] : null;
}

// The selection rule. `items` are the debate's turns in Record order, each
// {turn, onMeasure, controller} (controller: true for a House member named in the control
// sentence). `sides`: party letters that had members on the roll call (from the vote). Returns,
// per side, the selected turn and how it was chosen, or null when no member of that party spoke.
//   House: a side's floor manager (named in the control sentence) when there is one of that party:
//          that member's first statement. Otherwise the first statement by any member of the party.
//   Senate: the first statement by a member of the party in a section about the measure.
// Each turn is first cut at a paragraph that is not the speaker's own words (ownTurn, below).
export function selectStatements(items, sides) {
  const out = {};
  const own = items.map((x) => ({ ...x, turn: ownTurn(x.turn) }));
  for (const side of sides) {
    const ofParty = own.filter((x) => x.onMeasure && x.turn.speaker?.party === side && isStatement(x.turn));
    const managers = ofParty.filter((x) => x.controller);
    const pick = managers[0] ?? ofParty[0] ?? null;
    out[side] = pick ? { item: pick, how: managers[0] ? "manager" : "first" } : null;
  }
  return out;
}

// Roll-call markers as printed: House "[Roll No. 101]", Senate "[Rollcall Vote No. 318 Leg.]".
export const rollMarker = (chamber, roll) => chamber === "house"
  ? new RegExp(`\\[\\s*Roll\\s+No\\.\\s+${roll}\\s*\\]`) : new RegExp(`\\[\\s*Rollcall\\s+Vote\\s+No\\.\\s+${roll}(?:\\s+Leg\\.)?\\s*\\]`);

// Which votes count as passage or adoption (the question as the clerk worded it): in lib/wordsVotes.js,
// shared with the site.
export { isPassageQuestion, isPassageType } from "../../lib/wordsVotes.js";

// The speaking-turn index ("Their words and their votes" on member pages): every turn in a debate
// that the rule above reads, by any member, that is on the measure and counts as a statement (the
// same 100-word substance rule). `items` as for selectStatements, each with `seq` (its index among
// its article's turns). The same for every member and party; nothing about content is read.
//
// A turn ends at a paragraph the turn parser doesn't treat as a new turn but which
// is not the speaker's own words (checked against the Record, Dec 1, 2026): a member's name printed
// with a colon instead of a period (a misprint: "Mr. CLYDE:" on H797, Feb 25, 2025, which otherwise
// left his remarks inside Mr. Arrington's turn), and the chair's and clerk's cloture-motion lines
// printed without the chair's label ("The cloture motion having been presented under rule XXII...",
// "The senior assistant bill clerk read as follows:", S287, Jan 27, 2026). The words before it are
// kept; the rest is left out rather than credited to anyone. Used by the index and by selectStatements.
const MID_BREAK = /^(?:(?:Mr|Ms|Mrs|Miss)\. (?:[A-Z][a-z]{0,2})?[A-Z][A-Z'\-]+(?: [A-Z][A-Z'\-]+)*(?: of [A-Z][a-z]+(?: [A-Z][a-z]+)*)?:\s|The cloture motion having been presented|The (?:senior |assistant |senior assistant |acting )?(?:bill|legislative|journal) clerk read)/;
export function ownTurn(turn) {
  const i = (turn.paras ?? []).findIndex((p, k) => k > 0 && MID_BREAK.test(p));
  return i < 0 ? turn : { ...turn, paras: turn.paras.slice(0, i) };
}
export function speakingTurns(items) {
  return (items ?? []).map((x) => ({ ...x, turn: ownTurn(x.turn) })).filter((x) => x.onMeasure && isStatement(x.turn));
}

// govinfo links for a granule.
export const granuleUrls = (day, id) => ({
  details: `https://www.govinfo.gov/app/details/CREC-${day}/${id}`,
  html: `https://www.govinfo.gov/content/pkg/CREC-${day}/html/${id}.htm`,
  pdf: `https://www.govinfo.gov/content/pkg/CREC-${day}/pdf/${id}.pdf`,
});

// One indexed turn -> a floor_turns row: where it is, how long, and its opening words as printed.
export function turnIndexRow(v, bill, item) {
  const { turn, day, g, seq } = item;
  const text = turnText(turn);
  const urls = granuleUrls(day, g.id);
  return {
    granule_id: g.id, seq, congress: bill.congress, bill_type: bill.bill_type, number: bill.number, vote_id: v.vote_id,
    chamber: v.chamber, bioguide_id: turn.speaker.bioguide, party: turn.speaker.party ?? null, printed_name: turn.label,
    record_date: day, page: turn.page ?? g.startPage ?? null, source_url: urls.details, pdf_url: urls.pdf,
    word_count: wordCount(text), substantive_words: substantiveWords(text), excerpt: excerpt(text),
  };
}
