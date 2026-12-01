// Campaign money across current members of Congress, one two-year FEC cycle: the rows behind the
// /money table and the chamber medians shown beside each share on member pages.
// Pure functions; scripts/data/money-compare.mjs reads the tables and writes the JSON.
//
// Rules (the same for every member):
// - The cycle is the latest one whose general election has passed (2026 from Nov 3, 2026 until the
//   2028 election). Reports filed after the election keep adding to it; each row says how far its
//   reports go ("through").
// - One campaign per member: the FEC candidate ID for the office the member holds now (H for House,
//   S for Senate), the one with the largest receipts if there are several. Other campaigns the member
//   ran in the same cycle (e.g. a House member running for Senate) are listed beside the row, never
//   added in, since money moves between a candidate's committees and would be counted twice.
// - Shares: small gifts, PACs, party committees and the candidate's own money as a share of total
//   receipts; in-state as a share of itemized individual money (only itemized gifts carry an address).
// - Medians per chamber over voting members (delegates and the resident commissioner are listed but
//   not counted, as with the vote medians). A member without data for a column is left out of that
//   column's median, never counted as zero.
import { generalElectionDate } from "./upForElection.js";

export function moneyCycle(today) {
  const y = Number(today.slice(0, 4));
  const even = y % 2 === 0 ? y : y - 1;
  return today > generalElectionDate(even) ? even : even - 2;
}

export const TERRITORIES = new Set(["DC", "PR", "GU", "VI", "AS", "MP"]);
const num = (v) => (v == null || v === "" ? null : Number(v));
const officeOf = (fecId) => ({ H: "house", S: "senate", P: "president" })[fecId?.[0]] ?? null;

// The campaign shown for a member, and the member's other campaigns that cycle.
export function pickCampaign(rows, chamber) {
  const sorted = [...rows].sort((a, z) => (num(z.receipts) ?? 0) - (num(a.receipts) ?? 0) || a.fec_candidate_id.localeCompare(z.fec_candidate_id));
  const main = sorted.find((r) => officeOf(r.fec_candidate_id) === chamber) ?? null;
  // Another ID for the same office with identical totals is the same committee filed under a
  // second candidate ID (FEC issues a new one after some redistricting): not a separate campaign.
  const others = sorted.filter((r) => r !== main && !(main && officeOf(r.fec_candidate_id) === chamber && num(r.receipts) === num(main.receipts)));
  return { main, others };
}

export function median(values) {
  const v = values.filter((x) => x != null && Number.isFinite(x)).sort((a, z) => a - z);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const share = (part, whole) => (part == null || !(whole > 0) ? null : part / whole);
const round4 = (x) => (x == null ? null : Math.round(x * 10000) / 10000);
const round2 = (x) => (x == null ? null : Math.round(x * 100) / 100);

// Columns with a median. Shares are fractions (0–1); the rest are dollars.
export const MEDIAN_FIELDS = ["receipts", "smallShare", "pacShare", "partyShare", "inStateShare", "selfFunding", "loansFromCandidate", "partyMoney", "debt", "outsideFor", "outsideAgainst"];

// One member's figures from their chosen campaign's rows. Amounts the FEC totals leave empty count as
// zero (nothing reported on that line); detail tables with no rows at all for the campaign are null
// (not collected), so "none reported" and "not collected" stay different.
export function campaignFigures({ f, bySize, byState, outside, home, hasLoans }) {
  const receipts = num(f.receipts) ?? 0;
  const z = (v) => num(v) ?? 0;
  const small = bySize.length ? bySize.filter((r) => Number(r.size_bucket) === 0).reduce((a, r) => a + z(r.total), 0) : null;
  const stateTotal = byState.reduce((a, r) => a + z(r.total), 0);
  const inState = byState.filter((r) => r.state === home).reduce((a, r) => a + z(r.total), 0);
  const ie = (side) => outside.filter((o) => o.support_oppose === side).reduce((a, r) => a + z(r.total), 0);
  return {
    receipts: round2(receipts),
    small: round2(small),
    smallShare: round4(share(small, receipts)),
    pac: round2(z(f.pac_contributions)),
    pacShare: round4(share(z(f.pac_contributions), receipts)),
    partyMoney: round2(z(f.party_contributions)),
    partyShare: round4(share(z(f.party_contributions), receipts)),
    inStateShare: byState.length && stateTotal > 0 ? round4(inState / stateTotal) : null,
    selfFunding: round2(z(f.candidate_self_funding)),
    // Loans are stored only once the loans migration and FEC job have run; until then, not collected.
    loansFromCandidate: hasLoans && f.loans_from_candidate != null ? round2(z(f.loans_from_candidate)) : null,
    debt: round2(z(f.debts_owed)),
    // Outside spending is collected with the detail job: no detail rows at all means not collected.
    outsideFor: bySize.length || outside.length ? round2(ie("support")) : null,
    outsideAgainst: bySize.length || outside.length ? round2(ie("oppose")) : null,
    through: f.coverage_end_date ?? null,
  };
}

const groupBy = (rows, key) => {
  const m = new Map();
  for (const r of rows) { const k = r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return m;
};

// seats: serving seat_holders rows; members: bioguide_id, names; finance/bySize/byState/outside: the
// cycle's rows. Returns the file written to public/data/money/congress.json.
export function buildMoneyCompare({ cycle, seats, members, finance, bySize, byState, outside, builtAt }) {
  const who = new Map(members.map((m) => [m.bioguide_id, m]));
  const fin = groupBy(finance.filter((f) => Number(f.cycle) === cycle), "bioguide_id");
  const size = groupBy(bySize.filter((r) => Number(r.cycle) === cycle), "fec_candidate_id");
  const st = groupBy(byState.filter((r) => Number(r.cycle) === cycle), "fec_candidate_id");
  const ie = groupBy(outside.filter((r) => Number(r.cycle) === cycle), "fec_candidate_id");
  const hasLoans = finance.some((f) => f.loans_from_candidate != null);
  const rows = seats.map((s) => {
    const m = who.get(s.bioguide_id) ?? {};
    const { main, others } = pickCampaign(fin.get(s.bioguide_id) ?? [], s.chamber);
    const id = main?.fec_candidate_id;
    const figures = main ? campaignFigures({ f: main, bySize: size.get(id) ?? [], byState: st.get(id) ?? [], outside: ie.get(id) ?? [], home: s.state, hasLoans }) : null;
    return {
      id: s.bioguide_id,
      name: m.official_full_name ?? [m.first_name, m.last_name].filter(Boolean).join(" "),
      sortName: [m.last_name, m.first_name].filter(Boolean).join(", "),
      chamber: s.chamber, state: s.state, district: s.district ?? null, party: s.party,
      voting: !(s.chamber === "house" && TERRITORIES.has(s.state)),
      fecId: id ?? null,
      ...(figures ?? {}),
      others: others.map((o) => ({ fecId: o.fec_candidate_id, office: officeOf(o.fec_candidate_id), receipts: round2(num(o.receipts) ?? 0) })),
    };
  }).sort((a, z) => a.sortName.localeCompare(z.sortName) || a.id.localeCompare(z.id));
  const medians = {};
  for (const chamber of ["house", "senate"]) {
    const counted = rows.filter((r) => r.chamber === chamber && r.voting && r.fecId);
    medians[chamber] = { members: counted.length };
    for (const k of MEDIAN_FIELDS) {
      const m = median(counted.map((r) => r[k]));
      medians[chamber][k] = m == null ? null : k.endsWith("Share") ? round4(m) : round2(m);
    }
  }
  const through = rows.map((r) => r.through).filter(Boolean).sort();
  return {
    cycle, builtAt, hasLoans,
    throughLatest: through.at(-1) ?? null,
    throughEarliest: through[0] ?? null,
    medians,
    rows,
  };
}

// The small file member pages load: medians only.
// FEC.gov page for a candidate ID's cycle (the same link the FEC job stores as source_url).
export const fecCandidateUrl = (fecId, cycle) => `https://www.fec.gov/data/candidate/${fecId}/?cycle=${cycle}`;

export const mediansFile = (full) => ({ cycle: full.cycle, builtAt: full.builtAt, hasLoans: full.hasLoans, medians: full.medians });
