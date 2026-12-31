// Ingest roll-call votes and each member's position.
// Sources (no API key needed):
//   House:  https://clerk.house.gov/evs/{year}/roll{NNN}.xml
//   Senate: https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_{congress}_{session}.xml
//           https://www.senate.gov/legislative/LIS/roll_call_votes/vote{congress}{session}/vote_{congress}_{session}_{NNNNN}.xml
//
//   node scripts/ingest/votes.mjs                    # current Congress, new votes only
//   node scripts/ingest/votes.mjs --congress 118     # backfill another Congress
//   node scripts/ingest/votes.mjs --dry-run --limit 3  # fetch + parse a few, write nothing
//   node scripts/ingest/votes.mjs --amendments         # re-read stored amendment votes, writing only the amendment detail columns
//
// Incremental: picks up after the highest roll number already stored, and re-reads the
// last few in case the clerk corrected them. Positions keep the clerk's wording verbatim.
import { XMLParser } from "fast-xml-parser";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";

const REFETCH_LAST = 3;
const MAX_FETCHES_PER_RUN = 1500;
const PAUSE_MS = 150; // be polite to the clerks' servers

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, trimValues: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (v) => (v == null ? null : typeof v === "object" ? (v["#text"] ?? null) : String(v).trim() || null);
const int = (v) => (text(v) == null ? null : parseInt(text(v), 10));
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

const PARTY = { R: "Republican", D: "Democrat", I: "Independent", ID: "Independent" };
const CATEGORY = {
  yea: "yes", aye: "yes", guilty: "yes",
  nay: "no", no: "no", "not guilty": "no",
  present: "present",
  "not voting": "not_voting",
};
// Anything else (e.g. a candidate's name in the election of the Speaker) is 'other';
// the run logs which positions landed there so surprises are visible.
export const otherPositions = new Set();
export function category(position) {
  const p = String(position).trim().toLowerCase();
  const c = CATEGORY[p] ?? (p.startsWith("present") ? "present" : null); // e.g. 'Present, Giving Live Pair'
  if (!c) otherPositions.add(String(position).trim());
  return c ?? "other";
}

// Completeness check: do the positions we hold for a vote add up to the totals the clerk printed on it?
// Returns null when they do (or when there is nothing to compare: no totals, or positions outside
// yes/no/present/not_voting such as a Speaker election's candidate names), else a short description.
export function totalsMismatch(vote, rows) {
  const want = { yes: vote.yea_total, no: vote.nay_total, present: vote.present_total, not_voting: vote.not_voting_total };
  if (Object.values(want).every((v) => v == null)) return null;
  if (rows.some((r) => !(r.position_category in want))) return null;
  const got = { yes: 0, no: 0, present: 0, not_voting: 0 };
  for (const r of rows) got[r.position_category]++;
  const diff = Object.keys(want).filter((k) => want[k] != null && want[k] !== got[k]);
  return diff.length ? diff.map((k) => `${k} ${got[k]}/${want[k]}`).join(", ") : null;
}

const BILL_TYPES = new Set(["hr", "s", "hjres", "sjres", "hconres", "sconres", "hres", "sres"]);
// 'H R 30' / 'H.R. 30' / 'S.J.Res. 12' -> { bill_type: 'hr', bill_number: 30 }; else nulls
export function parseBillRef(ref) {
  const m = String(ref ?? "").match(/^([A-Za-z.\s]+?)\s*(\d+)$/);
  if (!m) return { bill_type: null, bill_number: null };
  const type = m[1].replace(/[.\s]/g, "").toLowerCase();
  return BILL_TYPES.has(type) ? { bill_type: type, bill_number: parseInt(m[2], 10) } : { bill_type: null, bill_number: null };
}

// Wall-clock time in Washington -> ISO timestamp (handles EST/EDT).
export function easternToIso(y, mo, d, h, mi) {
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(guess).find((p) => p.type === "timeZoneName").value; // e.g. 'GMT-5'
  const hours = parseInt(offset.replace("GMT", "") || "0", 10);
  return new Date(guess.getTime() - hours * 3600_000).toISOString();
}
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

export const yearFor = (congress, session) => 1789 + 2 * (congress - 1) + (session - 1);

// The clerks answer some missing votes with an ordinary page instead of a 404;
// anything that isn't a roll-call document returns null.
export function parseHouse(xml, url) {
  const doc = parser.parse(xml)["rollcall-vote"];
  if (!doc?.["vote-metadata"]) return null;
  const meta = doc["vote-metadata"];
  const [d, mon, y] = text(meta["action-date"]).split("-");
  const [h, mi] = (meta["action-time"]?.["@time-etz"] ?? "12:00").split(":").map(Number);
  const totals = meta["vote-totals"]?.["totals-by-vote"] ?? {};
  const legis = text(meta["legis-num"]);
  const ref = parseBillRef(legis);
  const congress = int(meta.congress);
  const vote = {
    chamber: "house",
    congress,
    session: parseInt(text(meta.session), 10),
    roll_number: int(meta["rollcall-num"]),
    voted_at: easternToIso(+y, MONTHS[mon.toLowerCase()], +d, h, mi),
    question: text(meta["vote-question"]) ?? "(no question recorded)",
    vote_type: text(meta["vote-type"]),
    result: text(meta["vote-result"]) ?? "(no result recorded)",
    required: null,
    description: text(meta["vote-desc"]),
    document_name: legis,
    bill_congress: ref.bill_type ? congress : null,
    bill_type: ref.bill_type,
    bill_number: ref.bill_number,
    amendment_ref: text(meta["amendment-num"]),
    // The House prints the author with the amendment's designation as one string; no statement of purpose.
    amendment_author: text(meta["amendment-author"]),
    amendment_purpose: null,
    amendment_to: null,
    yea_total: int(totals["yea-total"]),
    nay_total: int(totals["nay-total"]),
    present_total: int(totals["present-total"]),
    not_voting_total: int(totals["not-voting-total"]),
    source_url: url,
  };
  const recorded = list(doc["vote-data"]?.["recorded-vote"]);
  const positions = recorded.map((rv) => ({
    member_ref: rv.legislator["@name-id"],
    position: text(rv.vote),
    party_at_vote: PARTY[rv.legislator["@party"]] ?? rv.legislator["@party"],
    state_at_vote: rv.legislator["@state"],
  }));
  return { vote, positions };
}

export function parseSenate(xml, url) {
  const v = parser.parse(xml).roll_call_vote;
  if (!v?.vote_number) return null;
  // "January 9, 2025,  02:54 PM"
  const m = text(v.vote_date).match(/^(\w+)\s+(\d+),\s*(\d{4}),\s+(\d+):(\d+)\s*(AM|PM)$/i);
  if (!m) throw new Error(`unparsed Senate date "${text(v.vote_date)}"`);
  let hour = parseInt(m[4], 10) % 12;
  if (m[6].toUpperCase() === "PM") hour += 12;
  const doc = v.document ?? {};
  const docName = text(doc.document_name);
  let ref = parseBillRef(`${text(doc.document_type) ?? ""} ${text(doc.document_number) ?? ""}`.trim());
  // Amendment votes name the amendment as the document; the bill it amends is separate.
  if (!ref.bill_type) ref = parseBillRef(text(v.amendment?.amendment_to_document_number));
  const congress = int(v.congress);
  const count = v.count ?? {};
  const vote = {
    chamber: "senate",
    congress,
    session: int(v.session),
    roll_number: int(v.vote_number),
    voted_at: easternToIso(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2], hour, +m[5]),
    question: text(v.vote_question_text) ?? text(v.question) ?? "(no question recorded)",
    vote_type: null,
    result: text(v.vote_result_text) ?? text(v.vote_result) ?? "(no result recorded)",
    required: text(v.majority_requirement),
    description: text(v.vote_title),
    document_name: docName,
    bill_congress: ref.bill_type ? int(doc.document_congress) ?? congress : null, // amendment targets: same Congress
    bill_type: ref.bill_type,
    bill_number: ref.bill_number,
    amendment_ref: text(v.amendment?.amendment_number),
    // The Senate prints a statement of purpose and the amendment(s) it is offered to; no author.
    amendment_author: null,
    amendment_purpose: text(v.amendment?.amendment_purpose),
    amendment_to: [text(v.amendment?.amendment_to_amendment_number), text(v.amendment?.amendment_to_amendment_to_amendment_number)]
      .filter(Boolean).join(" to ") || null,
    yea_total: int(count.yeas),
    nay_total: int(count.nays),
    present_total: int(count.present),
    not_voting_total: int(count.absent),
    source_url: url,
  };
  const positions = list(v.members?.member).map((mb) => ({
    member_ref: text(mb.lis_member_id),
    position: text(mb.vote_cast),
    party_at_vote: PARTY[text(mb.party)] ?? text(mb.party),
    state_at_vote: text(mb.state),
  }));
  return { vote, positions };
}

async function get(url) {
  await sleep(PAUSE_MS);
  const res = await fetch(url, { headers: { "User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)" } });
  if (res.status === 404) return null;
  if (!res.ok) throw Object.assign(new Error(`GET ${url}: HTTP ${res.status}`), { status: res.status });
  return res.text();
}

// Since Dec 29, 2026 the House Clerk answers HTTP 500, not 404, for a roll call that doesn't exist. A 500 is
// read as "past the last roll call" only when the number is higher than any we have stored and the next two
// numbers don't exist either; otherwise it is an outage or a gap, and the run fails so someone looks.
export async function houseRoll(url, n, maxStored, read = get) {
  try { return await read(url(n)); } catch (e) {
    if (!(e.status >= 500) || n <= maxStored) throw e;
    for (const k of [n + 1, n + 2]) {
      const next = await read(url(k)).catch((x) => { if (x.status >= 500) return null; throw x; });
      if (next) throw e;
    }
    return null;
  }
}

const houseUrl = (year, n) => `https://clerk.house.gov/evs/${year}/roll${String(n).padStart(3, "0")}.xml`;
const senateMenuUrl = (c, s) => `https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_${c}_${s}.xml`;
const senateUrl = (c, s, n) =>
  `https://www.senate.gov/legislative/LIS/roll_call_votes/vote${c}${s}/vote_${c}_${s}_${String(n).padStart(5, "0")}.xml`;

async function senateCount(congress, session) {
  const xml = await get(senateMenuUrl(congress, session));
  if (!xml) return 0;
  const votes = list(parser.parse(xml).vote_summary?.votes?.vote);
  return votes.reduce((mx, v) => Math.max(mx, int(v.vote_number) ?? 0), 0);
}

// Which Congresses a run reads. Normally the one in session, from a few roll calls before the last
// stored. Around Jan 3 of a new Congress:
//   - for EARLY_DAYS days it re-reads the new Congress from roll call 1: members sworn in on Jan 3
//     reach the member list a day or more later, and their positions on the first votes (the
//     Speaker election) are skipped until then, so those votes are read again once they're known;
//   - for CATCH_UP_DAYS days it also reads the previous Congress, for votes taken in its last
//     hours that the last run before the switch hadn't seen.
// congresses: rows { number, start_date, end_date } (null in a dry run: worked out from the date).
export const EARLY_DAYS = 21, CATCH_UP_DAYS = 7;
export function votesPlan(today, congresses, explicit = null) {
  if (explicit) return [{ congress: explicit, fromStart: false }];
  const list = congresses ?? [118, 119, 120, 121, 122].map((n) => ({ number: n, start_date: `${1787 + 2 * n}-01-03`, end_date: `${1789 + 2 * n}-01-03` }));
  const cur = list.find((c) => c.start_date <= today && today < c.end_date);
  if (!cur) return [];
  const days = (Date.parse(today) - Date.parse(cur.start_date)) / 864e5;
  const plan = [{ congress: cur.number, fromStart: days < EARLY_DAYS }];
  if (days < CATCH_UP_DAYS && list.some((c) => c.number === cur.number - 1)) plan.unshift({ congress: cur.number - 1, fromStart: false });
  return plan;
}

// --amendments: read again every stored amendment vote that has no amendment detail yet, from its stored
// source_url, and write only the three detail columns (the positions and totals are not touched). Safe to
// repeat. Logged as its own job, "vote-amendments", so it doesn't count as a votes run.
const AMENDMENT_PAUSE_MS = 200; // on top of the 150 ms every read already waits
async function amendmentBackfill(db, limit, dryRun) {
  const todo = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("votes").select("vote_id,chamber,source_url,vote_key")
      .not("amendment_ref", "is", null).is("amendment_author", null).is("amendment_purpose", null).is("amendment_to", null)
      .order("vote_key").range(from, from + 999);
    if (error) throw new Error(`read amendment votes: ${error.message}`);
    todo.push(...data);
    if (data.length < 1000) break;
  }
  const work = todo.slice(0, limit);
  console.log(`${todo.length} amendment votes have no detail stored yet; reading ${work.length}`);
  let written = 0, empty = 0, skipped = 0;
  for (const v of work) {
    await sleep(AMENDMENT_PAUSE_MS);
    const xml = await get(v.source_url);
    const parsed = xml && (v.chamber === "house" ? parseHouse(xml, v.source_url) : parseSenate(xml, v.source_url));
    if (!parsed) { skipped++; continue; }
    const d = { amendment_author: parsed.vote.amendment_author, amendment_purpose: parsed.vote.amendment_purpose, amendment_to: parsed.vote.amendment_to };
    if (!d.amendment_author && !d.amendment_purpose && !d.amendment_to) { empty++; continue; }
    if (dryRun) { if (written < 5) console.log(v.vote_id, JSON.stringify(d)); written++; continue; }
    const { error } = await db.from("votes").update(d).eq("vote_id", v.vote_id);
    if (error) throw new Error(`update votes: ${String(error.message).slice(0, 200)}`);
    written++;
  }
  console.log(`amendment details written: ${written}; nothing printed on ${empty}; not a roll-call document ${skipped}`);
  return { rows_inserted: 0, rows_updated: written, note: empty || skipped ? `${empty} votes print no amendment detail; ${skipped} unreadable` : null };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const limit = arg("--limit") ? parseInt(arg("--limit"), 10) : Infinity;

  if (args.includes("--amendments")) {
    const adb = getClient({ readOnly: dryRun });
    const lim = Number.isFinite(limit) ? limit : Infinity;
    if (dryRun) await amendmentBackfill(adb, lim, true);
    else await withRun(adb, "vote-amendments", () => amendmentBackfill(adb, lim, false));
    return;
  }
  const db = dryRun ? null : getClient();
  const today = new Date().toISOString().slice(0, 10);
  let congresses = null;
  if (db) {
    const { data, error } = await db.from("congresses").select("number,start_date,end_date");
    if (error) throw new Error(`read congresses: ${error.message}`);
    congresses = data;
  }
  const plan = votesPlan(today, congresses, arg("--congress") ? parseInt(arg("--congress"), 10) : null);
  if (!plan.length) throw new Error(`no congress covers ${today}`);
  const currentYear = new Date().getUTCFullYear();

  const makeRun = (congress, fromStart) => async () => {
    const sessions = [1, 2].filter((s) => yearFor(congress, s) <= currentYear);
    if (fromStart) console.log(`Congress ${congress} began less than ${EARLY_DAYS} days ago: re-reading its roll calls from the first, so positions of members added since are filled in`);
    // Map Senate LIS ids and known bioguide ids to members.
    const members = db ? await fetchAll(db, "members", "bioguide_id,lis_id") : [];
    const known = new Set(members.map((m) => m.bioguide_id));
    const byLis = new Map(members.filter((m) => m.lis_id).map((m) => [m.lis_id, m.bioguide_id]));
    const stored = db ? await fetchAll(db, "votes", "chamber,congress,session,roll_number") : [];
    const maxStored = (chamber, s) =>
      stored.filter((v) => v.chamber === chamber && v.congress === congress && v.session === s)
        .reduce((mx, v) => Math.max(mx, v.roll_number), 0);

    let fetched = 0, voteCount = 0, positionCount = 0, unmatched = 0;
    const unmatchedRefs = new Set();
    const mismatched = []; // 'vote id (kind stored/printed)': positions that don't add up to the vote's totals
    const save = async ({ vote, positions }) => {
      const rows = [];
      for (const p of positions) {
        const bioguide = vote.chamber === "house" ? p.member_ref : byLis.get(p.member_ref);
        if (db && (!bioguide || !known.has(bioguide))) { unmatched++; unmatchedRefs.add(p.member_ref); continue; }
        rows.push({
          bioguide_id: bioguide ?? p.member_ref,
          position: p.position,
          position_category: category(p.position),
          party_at_vote: p.party_at_vote,
          state_at_vote: p.state_at_vote,
        });
      }
      const off = totalsMismatch(vote, rows);
      if (off) mismatched.push(`${vote.chamber}-${vote.congress}-${vote.session}-${vote.roll_number} (${off})`);
      if (dryRun) {
        if (voteCount < 2) console.log(JSON.stringify(vote), "\n  sample positions:", JSON.stringify(rows.slice(0, 2)));
      } else {
        // Positions reference the vote's integer key, assigned by the database.
        const { data: saved, error: voteErr } = await db.from("votes")
          .upsert(vote, { onConflict: "vote_id" }).select("vote_key").single();
        if (voteErr) throw new Error(`upsert votes: ${String(voteErr.message).slice(0, 200)}`);
        await upsertBatches(db, "vote_positions", rows.map((r) => ({ vote_key: saved.vote_key, ...r })), "vote_key,bioguide_id");
      }
      voteCount++;
      positionCount += rows.length;
    };

    // --relink: re-read Senate votes about an amendment that have no bill yet (stored before
    // the parser read amendment_to_document_number). Upserts make this safe to repeat.
    if (args.includes("--relink") && db) {
      const { data: stale, error: staleErr } = await db.from("votes").select("session,roll_number")
        .eq("chamber", "senate").eq("congress", congress).is("bill_type", null).like("question", "%Amdt%");
      if (staleErr) throw new Error(`read unlinked votes: ${staleErr.message}`);
      for (const v of stale) {
        const url = senateUrl(congress, v.session, v.roll_number);
        const xml = await get(url);
        fetched++;
        const parsed = xml && parseSenate(xml, url);
        if (parsed) await save(parsed);
      }
      console.log(`relinked: re-read ${stale.length} Senate amendment votes`);
    }

    for (const s of sessions) {
      // House: walk roll numbers until the clerk returns 404.
      const year = yearFor(congress, s);
      for (let n = fromStart ? 1 : Math.max(1, maxStored("house", s) - REFETCH_LAST + 1); fetched < MAX_FETCHES_PER_RUN && voteCount < limit; n++) {
        const url = houseUrl(year, n);
        const xml = await houseRoll((k) => houseUrl(year, k), n, maxStored("house", s));
        fetched++;
        const parsed = xml && parseHouse(xml, url);
        if (!parsed) break; // past the last roll call of the session
        await save(parsed);
      }
      // Senate: the session menu says how many votes exist.
      const total = await senateCount(congress, s);
      fetched++;
      for (let n = fromStart ? 1 : Math.max(1, maxStored("senate", s) - REFETCH_LAST + 1); n <= total && fetched < MAX_FETCHES_PER_RUN && voteCount < limit * 2; n++) {
        const url = senateUrl(congress, s, n);
        const xml = await get(url);
        fetched++;
        const parsed = xml && parseSenate(xml, url);
        if (!parsed) { console.log(`skipped ${url}: not a roll-call document`); continue; }
        await save(parsed);
      }
    }
    console.log(`Congress ${congress}: ${voteCount} votes, ${positionCount} positions, ${fetched} fetches`);
    if (otherPositions.size) console.log(`note: positions counted as 'other': ${[...otherPositions].slice(0, 20).join(", ")}`);
    if (mismatched.length) console.log(`positions do not add up to the printed totals on ${mismatched.length} votes: ${mismatched.slice(0, 10).join('; ')}`);
    if (unmatched) console.log(`warning: ${unmatched} positions skipped, no matching member: ${[...unmatchedRefs].slice(0, 20).join(", ")}`);
    if (fetched >= MAX_FETCHES_PER_RUN) console.log("fetch cap reached; the next run continues where this one stopped");
    if (db) {
      const { data: statRows, error: statErr } = await db.rpc("refresh_member_vote_stats");
      if (statErr) throw new Error(`refresh vote stats: ${statErr.message}`);
      console.log(`vote stats refreshed: ${statRows} member rows`);
    }
    // Logged to ingest_runs (public) so a gap shows up there and not only in a console nobody reads.
    const notes = [];
    if (mismatched.length) notes.push(`${mismatched.length} of ${voteCount} votes read this run have positions that don't add up to the printed totals; first: ${mismatched.slice(0, 5).join("; ")}`);
    if (unmatched) notes.push(`${unmatched} positions skipped, member not in members: ${[...unmatchedRefs].slice(0, 10).join(", ")}${unmatchedRefs.size > 10 ? ` (+${unmatchedRefs.size - 10} more)` : ""}`);
    return { rows_inserted: voteCount + positionCount, rows_updated: 0, note: notes.length ? notes.join(" | ").slice(0, 900) : null };
  };

  for (const { congress, fromStart } of plan) {
    const run = makeRun(congress, fromStart);
    if (dryRun) await run();
    else await withRun(db, `votes-${congress}`, run);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
