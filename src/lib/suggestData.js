import { plainFilter } from "./plainSummaries.js";
import { db } from "./db.js";
import { congressOn } from "../../lib/congress.js";
import { acronymQuery } from "../../lib/billTitles.js";
import { BILL_TYPES, parseBillQuery, numberPrefixRanges, rangesFilter, congressesSince118, prefixTsquery, rankBills, wordsOf } from "./suggest.js";

// Data for the header search suggestions. Members and full committees are small lists (about 700
// and 50 rows), loaded once per visit when the box is first focused and matched in the browser, so
// typing a name costs no request. Bills are looked up as the visitor types (debounced by the caller).

const MEMBER_COLUMNS = "bioguide_id,name,last_name,nickname,chamber,state,district,party,serving";
const BILL_COLUMNS = "congress,bill_type,number,title,short_title,name,latest_action_date";
const PAGE = 1000; // PostgREST's usual row cap per request

let directory = null;
export function loadDirectory() {
  directory ??= (async () => {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db.from("member_directory").select(MEMBER_COLUMNS)
        .order("bioguide_id").range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  })().catch((e) => { directory = null; throw e; });
  return directory;
}

let committees = null;
export function loadCommittees() {
  committees ??= db.from("committees").select("committee_id,name,chamber").is("parent_id", null).order("name")
    .then(({ data, error }) => { if (error) throw error; return data; })
    .catch((e) => { committees = null; throw e; });
  return committees;
}

// Bills for what's typed. A bill number: that number in every Congress we hold (newest first),
// then a few longer numbers starting with the same digits in the Congress in session. Words: titles
// via the bills `search` tsvector, the last word as a prefix, most recent action first. Each query
// reads the bills table directly (not the bill_list view, which joins sponsors) on an index:
// the primary key for numbers, the GIN index on `search` for words.
export async function fetchBills(q, signal) {
  const ref = parseBillQuery(q);
  if (ref) {
    const current = congressOn();
    const types = ref.bill_type ? [ref.bill_type] : BILL_TYPES;
    const exactQ = db.from("bills").select(BILL_COLUMNS).in("congress", congressesSince118(current))
      .in("bill_type", types).eq("number", ref.number).order("congress", { ascending: false });
    const ranges = ref.bill_type ? numberPrefixRanges(ref.number) : [];
    const prefixQ = ranges.length
      ? db.from("bills").select(BILL_COLUMNS).eq("congress", current).eq("bill_type", ref.bill_type)
        .or(rangesFilter(ranges)).order("number").limit(4)
      : null;
    const [exact, prefix] = await Promise.all([exactQ.abortSignal(signal), prefixQ?.abortSignal(signal)]);
    if (exact.error) throw exact.error;
    if (prefix?.error) throw prefix.error;
    // A bare number: newest Congress first, then bills and joint resolutions before simple ones.
    const exactRows = ref.bill_type ? exact.data
      : [...exact.data].sort((a, b) => b.congress - a.congress || BILL_TYPES.indexOf(a.bill_type) - BILL_TYPES.indexOf(b.bill_type));
    return { byNumber: true, ref, bills: [...exactRows, ...(prefix?.data ?? [])] };
  }
  const words = async (tsq) => {
    const { data, error } = await db.from("bills").select(BILL_COLUMNS)
      .textSearch("search", tsq, { config: "english" })
      .order("latest_action_date", { ascending: false, nullsFirst: false }).limit(25).abortSignal(signal);
    if (error) throw error;
    return data;
  };
  const tsq = prefixTsquery(q);
  if (!tsq) return { byNumber: false, bills: [] };
  // Every title and derived acronym (bill_titles); the bills-table search below is the fallback
  // until that table exists.
  const viaTitles = await searchBillTitles(q, { limit: 100, signal });
  if (viaTitles) {
    let bills = rankBills(viaTitles, q, 5);
    const shorter = prefixTsquery(q, { trim: 2 });
    if (!bills.length && shorter && shorter !== tsq) bills = rankBills(await searchBillTitles(q, { limit: 25, signal, trim: 2 }) ?? [], q, 5);
    return { byNumber: false, bills };
  }
  // Short titles that start with what's typed (trigram index on short_title), so the bill a
  // title names comes up even when newer bills mention the word.
  const lead = wordsOf(q).join(" ").replace(/[%_\\]/g, "");
  const startsQ = lead.length >= 3
    ? db.from("bills").select(BILL_COLUMNS).ilike("short_title", `${lead}%`)
      .order("latest_action_date", { ascending: false, nullsFirst: false }).limit(20).abortSignal(signal)
    : null;
  const [found, starts] = await Promise.all([words(tsq), startsQ]);
  const seen = new Set();
  let bills = rankBills([...(starts?.data ?? []), ...found].filter((b) => {
    const k = `${b.congress}-${b.bill_type}-${b.number}`;
    return seen.has(k) ? false : seen.add(k);
  }), q, 5);
  // The English stemmer can make an unfinished word miss ("securi" vs the stored "secur"): one
  // more try with it shortened.
  const shorter = prefixTsquery(q, { trim: 2 });
  if (!bills.length && shorter && shorter !== tsq) bills = rankBills(await words(shorter), q, 5);
  return { byNumber: false, bills };
}

// Bills whose titles of any type, or acronyms derived from them, match what's typed: one request
// to search_bill_titles (GIN index on bill_titles.search). An exact acronym match comes first.
// Rows carry matched_title / matched_type / acronym. Returns null when the function isn't there
// (migration not applied), so callers can fall back to the bills-table search.
export async function searchBillTitles(q, { congress = null, limit = 30, signal, trim = 0 } = {}) {
  const tsq = prefixTsquery(q, { trim });
  if (!tsq) return [];
  const ask = () => {
    const call = db.rpc("search_bill_titles", { p_tsquery: tsq, p_acronym: acronymQuery(q), p_congress: congress, p_limit: limit });
    return signal ? call.abortSignal(signal) : call;
  };
  let { data, error } = await ask();
  // A common word ("health") can pass the 3-second limit when the index isn't in memory; the same request
  // right after usually takes under a second. One more try, only for that error.
  if (error?.code === "57014" && !signal?.aborted) ({ data, error } = await ask());
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") return null;
    throw error;
  }
  if (!data.length || data[0].stage != null) return data;
  // Until the database function returns each bill's step, read the dates here (for ranking).
  const { data: steps } = await db.from("bills").select("congress,bill_type,number,reported_date,passed_house_date,passed_senate_date,presented_date,became_law_date,summary_text_replaced")
    .or(plainFilter(data).join(",")).limit(200);
  const by = new Map((steps ?? []).map((x) => [`${x.congress}-${x.bill_type}-${x.number}`, x]));
  return data.map((b) => ({ ...b, ...(by.get(`${b.congress}-${b.bill_type}-${b.number}`) ?? {}) }));
}

// State officials (every state alike) whose name contains each typed word, with their current
// office. Uses the trigram index on state_people.name.
export async function fetchStatePeople(q, signal) {
  const words = wordsOf(q).filter((w) => w.length >= 2).slice(0, 3);
  if (!words.length || words.join("").length < 3) return [];
  let query = db.from("state_people").select("id,name,state,party").eq("active", true);
  for (const w of words) query = query.ilike("name", `%${w.replace(/[%_\\]/g, "")}%`);
  const { data: people, error } = await query.order("name").limit(4).abortSignal(signal);
  if (error) throw error;
  if (!people.length) return [];
  const today = new Date().toISOString().slice(0, 10);
  const { data: roles, error: e2 } = await db.from("state_roles").select("person_id,type,district,start_date,end_date")
    .in("person_id", people.map((p) => p.id)).abortSignal(signal);
  if (e2) throw e2;
  const current = (id) => (roles ?? []).filter((r) => r.person_id === id && (!r.end_date || r.end_date > today))
    .sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? ""))[0] ?? null;
  return people.map((p) => ({ ...p, role: current(p.id) }));
}
