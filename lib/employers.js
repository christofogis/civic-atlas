// The /money employer and PAC lookups: which entries are not employers, how a typed name is compared with the
// employer spellings donors filed, and how matching rows are added up per member. Pure functions, tested in
// test/employers.test.js. Nothing here sorts employers into industries or merges spellings on its own: the
// visitor sees every spelling that matched and chooses which to include.

// Entries donors write in the employer field that don't name an employer. Compared with punctuation and
// spaces removed, so "SELF - EMPLOYED" and "RETIRED." match; common misspellings of self-employed
// ("SELF EMPLYED") are caught by the SELFE...D pattern. Listed on /methods.
const NOT_AN_EMPLOYER_WORDS = /^(|NA|NULL|NONE|RETIRED|NARETIRED|SELF|SELFE[A-Z]{3,7}D|NOTEMPLOYED|UNEMPLOYED|HOMEMAKER|STUDENT|INFORMATIONREQUESTED.*|REQUESTED|ENTREPRENEUR)$/;
export const isNotAnEmployer = (s) => NOT_AN_EMPLOYER_WORDS.test(String(s ?? "").toUpperCase().replace(/[^A-Z]/g, ""));

// Words for comparing: upper case, "&" as AND, everything else that isn't a letter or digit as a space.
export const employerWords = (s) => String(s ?? "").toUpperCase().replace(/&/g, " AND ").replace(/[^A-Z0-9]+/g, " ").trim().split(" ").filter(Boolean);

const hasRun = (words, run) => {
  if (!run.length) return false;
  for (let i = 0; i + run.length <= words.length; i++) if (run.every((w, j) => words[i + j] === w)) return true;
  return false;
};

// Spellings the database found by text (any that contain what was typed) -> each marked `whole`: the typed
// words appear as whole, consecutive words in the spelling ("NVIDIA CORP" and "NVIDIA, INC." for "nvidia";
// not "NVIDIAN" or "ENVIDIA"). `whole` spellings start checked; the rest are listed unchecked, never dropped.
// `fields(item)` lists the texts to compare (default: the employer); the typed words must run together within one.
// Sorted whole matches first, then by text.
export function classifySpellings(query, spellings, fields = (s) => [s.employer]) {
  const run = employerWords(query);
  const label = (s) => String(fields(s)[0] ?? "");
  return spellings.map((s) => ({ ...s, whole: fields(s).some((t) => hasRun(employerWords(t), run)) }))
    .sort((a, z) => (z.whole - a.whole) || label(a).localeCompare(label(z)));
}

// An ILIKE pattern that matches the typed text literally.
export const containsPattern = (q) => `%${String(q).trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// FEC's own search of itemized individual contributions to one committee from one or more employer spellings
// (the page lists donors by name there; this site does not).
export function fecEmployerUrl(committeeId, cycle, employers) {
  const p = new URLSearchParams({ committee_id: committeeId, two_year_transaction_period: String(cycle), data_type: "processed" });
  for (const e of employers) p.append("contributor_employer", e);
  return `https://www.fec.gov/data/receipts/individual-contributions/?${p}`;
}

// FEC's search of what one committee gave to another.
export const fecPacGiftsUrl = (giverId, recipientId, cycle) =>
  `https://www.fec.gov/data/receipts/?${new URLSearchParams({ committee_id: recipientId, contributor_id: giverId, two_year_transaction_period: String(cycle), data_type: "processed" })}`;

// Facts for the chosen spellings -> one entry per member and cycle:
//   facts: [{ employer_id, total, contributions, cc: { committee_id, cycle, bioguide_id, itemized_individual } }]
//   names: Map employer_id -> spelling;  include: Set of employer_ids the visitor has checked.
// Returns Map bioguide_id -> { [cycle]: { committeeId, total, contributions, itemized, spellings: [..] } }.
export function addByMember(facts, names, include) {
  const out = new Map();
  for (const f of facts) {
    if (!include.has(f.employer_id) || !f.cc?.bioguide_id) continue;
    const byCycle = out.get(f.cc.bioguide_id) ?? {};
    const cur = byCycle[f.cc.cycle] ?? { committeeId: f.cc.committee_id, total: 0, contributions: 0, itemized: f.cc.itemized_individual == null ? null : Number(f.cc.itemized_individual), spellings: [] };
    cur.total += Number(f.total ?? 0);
    cur.contributions += Number(f.contributions ?? 0);
    cur.spellings.push(names.get(f.employer_id) ?? String(f.employer_id));
    byCycle[f.cc.cycle] = cur;
    out.set(f.cc.bioguide_id, byCycle);
  }
  return out;
}

// The same for committees' gifts: rows [{ giver_committee_id, cycle, bioguide_id, recipient_committee_id, total, contributions }].
export function addPacByMember(rows, include) {
  const out = new Map();
  for (const r of rows) {
    if (!include.has(r.giver_committee_id)) continue;
    const byCycle = out.get(r.bioguide_id) ?? {};
    const cur = byCycle[r.cycle] ?? { recipientId: r.recipient_committee_id, total: 0, contributions: 0, givers: [] };
    cur.total += Number(r.total ?? 0);
    cur.contributions += Number(r.contributions ?? 0);
    cur.givers.push(r.giver_committee_id);
    byCycle[r.cycle] = cur;
    out.set(r.bioguide_id, byCycle);
  }
  return out;
}

// One line of the table, in the order shown: alphabetical by last name unless a column is chosen.
// rows: [{ id, sortName, byCycle }]; key: "name" or `${cycle}:total|share|itemized`. Missing values go last.
export function sortRows(rows, key, desc) {
  const val = (r) => {
    const [cycle, what] = String(key).split(":");
    const c = r.byCycle?.[cycle];
    if (!c) return null;
    if (what === "share") return c.itemized > 0 ? c.total / c.itemized : null;
    return c[what] ?? null;
  };
  const byName = (a, z) => a.sortName.localeCompare(z.sortName) || a.id.localeCompare(z.id);
  if (!key || key === "name") return [...rows].sort(byName);
  return [...rows].sort((a, z) => {
    const va = val(a), vz = val(z);
    if (va == null || vz == null) return (va == null) - (vz == null) || byName(a, z);
    return (desc ? vz - va : va - vz) || byName(a, z);
  });
}

// ---- Which committee-cycles the ingest job reads, and in what order ---------------------------------------

// A member's FEC candidate IDs for the chamber they serve in: "H..." for the House, "S..." for the Senate.
// A campaign for another office in the same cycle is left out, as on the comparison table, because money
// moves between a candidate's committees and would be counted twice.
export const idsForChamber = (ids, chamber) => (ids ?? []).filter((id) => id.startsWith(chamber === "senate" ? "S" : "H"));

// Latest cycle with money, and the one before.
export const cyclesFrom = (summaries) => {
  const latest = Math.max(0, ...summaries.filter((s) => s.receipts > 0).map((s) => s.cycle));
  return latest ? [latest, latest - 2] : [];
};

// What to read next. members: [{ bioguide_id, chamber, fec_candidate_ids }] (serving members); summaries:
// [{ fec_candidate_id, cycle, receipts }]; known: Map "cand|cycle" -> { fetched_at: ms | null }; now: ms.
// Order: never seen, then seen without a full employer list, then stale ones, oldest first. A cycle is stale
// after 6 days (latest) or 75 days (the one before, which is closed and changes only by amended reports).
export function planWork({ members, summaries, known, cycles, now, staleDays = [6, 75] }) {
  const money = new Set(summaries.filter((s) => s.receipts > 0).map((s) => `${s.fec_candidate_id}|${s.cycle}`));
  const out = [];
  for (const m of members) {
    for (const cand of idsForChamber(m.fec_candidate_ids, m.chamber)) {
      cycles.forEach((cycle, i) => {
        if (!money.has(`${cand}|${cycle}`)) return;
        const k = known.get(`${cand}|${cycle}`);
        const age = k?.fetched_at == null ? Infinity : now - k.fetched_at;
        if (k && age < staleDays[i] * 864e5) return;
        out.push({ bioguide_id: m.bioguide_id, cand, cycle, known: k ?? null, rank: !k ? 0 : k.fetched_at == null ? 1 : 2, age });
      });
    }
  }
  // Latest cycle before the older one within a rank; within a rank the longest-unread first, ties by ID so the order is stable.
  return out.sort((a, z) => a.rank - z.rank || z.age - a.age || z.cycle - a.cycle || a.cand.localeCompare(z.cand));
}

// OpenFEC by_employer rows -> rows to store: placeholders dropped, one row per spelling exactly as filed.
export function employerRows(results) {
  const by = new Map();
  for (const r of results) {
    const employer = String(r.employer ?? "").trim();
    if (!employer || isNotAnEmployer(employer)) continue;
    const cur = by.get(employer) ?? { employer, total: 0, contributions: 0 };
    cur.total += Number(r.total ?? 0);
    cur.contributions += Number(r.count ?? 0);
    by.set(employer, cur);
  }
  return [...by.values()].map((r) => ({ ...r, total: Math.round(r.total * 100) / 100 }));
}

// The FEC's own codes for committees (CMTE_TP and ORG_TP in its committee master file), shown as the FEC words
// them. The site adds no categories of its own.
export const FEC_COMMITTEE_TYPE = {
  C: "Communication cost", D: "Delegate committee", E: "Electioneering communication", H: "House", I: "Independent expenditor",
  N: "PAC - nonqualified", O: "Super PAC (independent expenditure-only)", P: "Presidential", Q: "PAC - qualified", S: "Senate",
  U: "Single-candidate independent expenditure", V: "Hybrid PAC - nonqualified", W: "Hybrid PAC - qualified",
  X: "Party - nonqualified", Y: "Party - qualified", Z: "National party nonfederal account",
};
export const FEC_ORG_TYPE = { C: "Corporation", L: "Labor organization", M: "Membership organization", T: "Trade association", V: "Cooperative", W: "Corporation without capital stock" };
