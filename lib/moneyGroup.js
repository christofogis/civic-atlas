// /money/compare: a reader-built comparison of a group of members (a hearing's committee at the time, or a
// committee for a Congress) with one employer's chosen spellings or one company PAC's chosen committees.
// Pure functions, tested in test/moneyGroup.test.js. The SQL function money_compare_group returns the raw
// figures; this file turns them into table rows, the context figures, and the shareable URL state.
// Nothing here ranks, labels or interprets: every member of the group is a row, zeros included.
import { sortRows } from "./employers.js";

// Median over every value given, zeros included (the caller passes one value per counted member).
export function medianOf(values) {
  const v = values.filter((x) => x != null && Number.isFinite(x)).sort((a, z) => a - z);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round(((v[m - 1] + v[m]) / 2) * 100) / 100;
}

// A member's amount as a share of the context total (their total itemized individual contributions for an
// employer, or their total PAC/other-committee contributions for a PAC). Null when there is no context total.
export const shareOf = (total, context) => (context != null && Number(context) > 0 ? Number(total) / Number(context) : null);

// Rows for the table: one per member of the group, each with byCycle[cycle] = { total, contributions, itemized,
// share, linkId, labels } when the member's committee for that cycle has been read, and no entry (shown as
// "not collected", not as zero) when it hasn't.
// members: [{ id, name, first_name, last_name, party, chamber, state, district }]; figures: [{ id, cycle, link_id,
// total, gifts, context, labels }].
export function buildRows(members, figures) {
  const by = new Map();
  for (const f of figures) {
    const o = by.get(f.id) ?? {};
    const context = f.context == null ? null : Number(f.context);
    o[f.cycle] = { linkId: f.link_id ?? null, total: Number(f.total ?? 0), contributions: Number(f.gifts ?? 0), itemized: context,
      share: shareOf(f.total ?? 0, context), labels: f.labels ?? [] };
    by.set(f.id, o);
  }
  return members.map((m) => ({ ...m, sortName: `${m.last_name ?? m.name}, ${m.first_name ?? ""}`, byCycle: by.get(m.id) ?? {} }));
}

// The group's own figures for one cycle, over the members whose committee was read that cycle.
export function groupSummary(rows, cycle) {
  const have = rows.filter((r) => r.byCycle[cycle]);
  const totals = have.map((r) => r.byCycle[cycle].total);
  return {
    members: rows.length, counted: have.length,
    receiving: totals.filter((t) => t !== 0).length,
    total: Math.round(totals.reduce((n, t) => n + t, 0) * 100) / 100,
    median: medianOf(totals),
    gifts: have.reduce((n, r) => n + r.byCycle[cycle].contributions, 0),
  };
}

// The chamber's figures for one cycle from the SQL function's `chambers` list (every serving voting member
// whose committee was read, zeros included). Null when that chamber has no figures for the cycle.
export const chamberSummary = (chambers, chamber, cycle) => {
  const c = (chambers ?? []).find((x) => x.chamber === chamber && x.cycle === cycle);
  return c ? { members: Number(c.members), receiving: Number(c.receiving), total: Number(c.total), median: c.median == null ? null : Number(c.median), votingMembers: Number(c.voting_members) } : null;
};

export { sortRows };

// ---- URL state ---------------------------------------------------------------------------------------------
// ?hearing=ID | ?committee=HSAP01&congress=119   the group
// ?by=employer|pac  &employer=text &employer_ids=1,2   (or &pac=text &pac_ids=C001,C002)
// ?sort=2026:total &dir=desc   (absent: alphabetical by last name)
const intList = (s, max) => [...new Set(String(s ?? "").split(",").map((x) => x.trim()).filter((x) => /^\d{1,9}$/.test(x)).map(Number))].slice(0, max);
const idList = (s, max) => [...new Set(String(s ?? "").split(",").map((x) => x.trim()).filter((x) => /^C\d{8}$/.test(x)))].slice(0, max);

export function parseState(params, { firstCongress = 118, lastCongress = 119 } = {}) {
  const g = (k) => params.get(k) ?? "";
  const hearing = /^\d{1,9}$/.test(g("hearing")) ? g("hearing") : "";
  const committee = !hearing && /^[A-Z]{4}\d{0,2}$/.test(g("committee")) ? g("committee") : "";
  const c = Number(g("congress"));
  const congress = Number.isInteger(c) && c >= firstCongress && c <= lastCongress ? c : null;
  const employerIds = intList(g("employer_ids"), 500);
  const pacIds = idList(g("pac_ids"), 300);
  const by = g("by") === "pac" || (g("by") !== "employer" && !employerIds.length && pacIds.length) ? "pac" : "employer";
  const sort = /^(name|\d{4}:(total|share|itemized))$/.test(g("sort")) ? g("sort") : "";
  return { hearing, committee, congress, by, employer: g("employer").slice(0, 80), employerIds, pac: g("pac").slice(0, 80), pacIds, sort, desc: g("dir") === "desc" };
}

// State -> query string (without "?"), in a fixed order, omitting empty parts, so the same view is the same link.
export function buildSearch(s) {
  const p = new URLSearchParams();
  if (s.hearing) p.set("hearing", s.hearing);
  else if (s.committee) { p.set("committee", s.committee); if (s.congress) p.set("congress", String(s.congress)); }
  if (s.by === "pac") { p.set("by", "pac"); if (s.pac) p.set("pac", s.pac); if (s.pacIds?.length) p.set("pac_ids", [...s.pacIds].sort().join(",")); }
  else { if (s.employer) p.set("employer", s.employer); if (s.employerIds?.length) p.set("employer_ids", [...s.employerIds].sort((a, z) => a - z).join(",")); }
  if (s.sort && s.sort !== "name") { p.set("sort", s.sort); if (s.desc) p.set("dir", "desc"); }
  return p.toString();
}
export const comparePath = (s) => { const q = buildSearch(s); return `/money/compare${q ? `?${q}` : ""}`; };

// The committee ids to try for a meeting's roster: the subcommittee first, then its full committee.
export const rosterIds = (committeeIds) => [...committeeIds.filter((c) => c.length > 4), ...committeeIds.filter((c) => c.length === 4)];
