// Who has filed with the FEC for a seat's next election. Pure functions plus one loader that takes
// a Supabase client; the component is src/components/YourSay.jsx, the ingest is
// scripts/ingest/fec-candidates.mjs. Same rules for every seat and every party.
import { seatElections, filedLetter } from "./yourSay.js";
import { nextElectionYear } from "./congress.js";

// Elections the ingest loads: House for the next election only; Senate for the next three, so every
// Senate class is covered (2028, 2030, 2032 as of Dec 2026).
export function ingestCycles(now = new Date()) {
  const y = nextElectionYear(now);
  return [{ year: y, offices: ["H", "S"] }, { year: y + 2, offices: ["S"] }, { year: y + 4, offices: ["S"] }];
}

// The candidates-table query for a serving seat: the election year its next election falls in, plus
// office, state and (House) district. null when the seat has no election date to map.
export function filerQuery(seat, today) {
  const e = seatElections(seat, today);
  if (!e) return null;
  const house = seat.chamber !== "senate";
  return { year: e.next.year, office: house ? "H" : "S", state: seat.state, district: house ? seat.district : null };
}

const STATUS_RANK = { Incumbent: 0, Challenger: 1, "Open seat": 2 };

// Incumbent first, then by first filing date (earliest first; no date last), then by name. Everyone
// else is "as the FEC records it"; we do not order by party, money or anything else.
export function sortFilers(list) {
  return [...(list ?? [])].sort((a, b) =>
    (a.incumbent_challenge === "Incumbent" ? 0 : 1) - (b.incumbent_challenge === "Incumbent" ? 0 : 1)
    || (a.first_file_date ?? "9999").localeCompare(b.first_file_date ?? "9999")
    || String(a.name).localeCompare(String(b.name))
    || String(a.fec_candidate_id).localeCompare(String(b.fec_candidate_id)));
}

// "SCHIFF, ADAM" -> "Adam Schiff". Suffixes stay after the surname's person ("SMITH, JOHN JR." ->
// "John Smith Jr."); roman numerals stay capitals; titles the FEC puts last ("LIEW, SARAH SUN DR.")
// go in front; "DE LA CRUZ" -> "De La Cruz"; Mc and O' get the second capital. Names without a comma
// are only re-cased. The form as filed is kept in the FEC link's title.
const SUFFIX = /^(JR|SR)\.?$/i, ROMAN = /^(II|III|IV|V|VI)$/i, TITLE = /^(DR|MR|MRS|MS|HON|REV)\.?$/i;
const cap = (w) => {
  if (ROMAN.test(w)) return w.toUpperCase();
  if (SUFFIX.test(w)) return w[0].toUpperCase() + w[1].toLowerCase() + ".";
  if (TITLE.test(w)) { const t = w.replace(/\./g, ""); return t[0].toUpperCase() + t.slice(1).toLowerCase() + "."; }
  return w.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (m, p, c) => p + c.toUpperCase()).replace(/^(Mc)(\p{L})/u, (m, a, c) => a + c.toUpperCase());
};
export function displayName(filed) {
  const [last, ...restParts] = String(filed ?? "").trim().split(/\s*,\s*/);
  const words = (str) => str.split(/\s+/).filter(Boolean);
  let rest = words(restParts.join(" "));
  const front = [];
  while (rest.length > 1 && TITLE.test(rest[rest.length - 1])) front.unshift(rest.pop());
  const lastWords = words(last);
  // A suffix glued to the surname ("SMITH JR., JOHN") belongs after the whole name.
  const tail = [];
  while (rest.length > 1 && (SUFFIX.test(rest[rest.length - 1]) || ROMAN.test(rest[rest.length - 1]))) tail.unshift(rest.pop());
  while (lastWords.length > 1 && (SUFFIX.test(lastWords[lastWords.length - 1]) || ROMAN.test(lastWords[lastWords.length - 1]))) tail.unshift(lastWords.pop());
  // A suffix at the end of the first names ("JOHN JR.") stays at the end too.
  return [...front, ...rest, ...lastWords, ...tail].map(cap).join(" ");
}

// The FEC candidate page for a filer. Names are shown as filed ("PADILLA, ALEX").
export const fecCandidateUrl = (id) => `https://www.fec.gov/data/candidate/${encodeURIComponent(id)}/`;

// The shape the page renders: one row per filer, sorted.
export function filerRows(list) {
  return sortFilers(list).map((c) => ({
    id: c.fec_candidate_id, name: displayName(c.name), nameAsFiled: c.name, letter: filedLetter(c.party), partyAsFiled: c.party ?? null,
    status: c.incumbent_challenge ?? null,                     // 'Incumbent' | 'Challenger' | 'Open seat' | null
    firstFiled: c.first_file_date ?? null,                     // 'YYYY-MM-DD'
    hasRaised: c.has_raised_funds ?? null,                     // true | false | null (unknown)
    receipts: c.receipts ?? null,                              // for the two years ending in the election year; null = no totals yet
    coverageEnd: c.coverage_end_date ?? null,
    url: fecCandidateUrl(c.fec_candidate_id),
  }));
}

export const FILER_COLUMNS = "fec_candidate_id,name,party,incumbent_challenge,first_file_date,has_raised_funds,receipts,coverage_end_date";
export const FEC_REGISTER_URL = "https://www.fec.gov/help-candidates-and-committees/filing-reports/registering-candidate/";
// California: the Secretary of State's page for upcoming elections (the 2028 calendar was not posted when checked).
export const CA_CALENDAR_URL = "https://www.sos.ca.gov/elections/upcoming-elections";

// Everything the filed-candidates block needs for one seat:
// { year, rows, loaded, updated }  loaded = the candidates table has any rows for that year;
// updated = 'YYYY-MM-DD' of the last successful weekly FEC candidates run (null if unknown).
export async function loadFilers(db, seat, today) {
  const q = filerQuery(seat, today);
  if (!q) return null;
  let sel = db.from("candidates").select(FILER_COLUMNS).eq("election_year", q.year).eq("office", q.office).eq("state", q.state);
  if (q.office === "H") sel = sel.eq("district", q.district);
  const [{ data, error }, any, run] = await Promise.all([
    sel,
    db.from("candidates").select("fec_candidate_id", { count: "exact", head: true }).eq("election_year", q.year).eq("office", q.office),
    db.from("ingest_runs").select("finished_at").eq("job", "fec-candidates").eq("status", "succeeded").order("finished_at", { ascending: false }).limit(1),
  ]);
  if (error) return null;
  return { year: q.year, rows: filerRows(data), loaded: (any.count ?? 0) > 0, updated: run.data?.[0]?.finished_at?.slice(0, 10) ?? null };
}
