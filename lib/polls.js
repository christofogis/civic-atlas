// Approval polls (public/data/polls.json): the rules that decide which results are shown, kept in
// plain JS so the pages, the weekly stale check and the tests all use the same code.
//
// Dec 6, 2026 (Chris): margin and sample are shown as the pollster printed them, "not stated" when
// absent, and every group a release reports (adults, registered voters, likely voters) is shown.
//
// Rule (Chris, Dec 1, 2026; written out on /methods#polls): a pollster qualifies if it is a member
// of the AAPOR Transparency Initiative (the list copied from aapor.org is in polls.json, with the
// date it was checked), or is Gallup or Pew Research Center. A result is used only
// if it was published with fieldwork dates and its approve and disapprove figures. For each
// official, the latest result from each qualifying pollster whose fieldwork ended within the last
// 12 months is shown, side by side, approve and disapprove as published. Results are never
// averaged or combined, and never ranked by approval by default.

export const WINDOW_MONTHS = 12;
// The AAPOR Transparency Initiative member list is rechecked periodically; the weekly check warns
// when the last check is older than this many months.
export const AAPOR_RECHECK_MONTHS = 6;
export const POPULATIONS = ["adults", "registered voters", "likely voters"];
// Officials that aren't a member of Congress. A bioguide ID (one letter, six digits) is the rest.
export const NON_MEMBER_OFFICIALS = ["congress", "president"];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const BIOGUIDE = /^[A-Z]\d{6}$/;
const STATE_GOV = /^gov-[a-z]{2}$/; // a state governor, e.g. "gov-ca", if one is ever added

// The first day still inside the window: a result whose fieldwork ended on or after this date is
// shown on `today`. Same calendar day 12 months earlier (Feb 29 falls back to Feb 28).
export function windowStart(today, months = WINDOW_MONTHS) {
  const [y, m, d] = today.split("-").map(Number);
  const total = y * 12 + (m - 1) - months;
  const yy = Math.floor(total / 12), mm = (total % 12) + 1;
  const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

// True once the check is older than AAPOR_RECHECK_MONTHS (same calendar day that many months ago).
export const aaporListOverdue = (data, today) => {
  const c = data?.aapor_ti?.checked;
  return !ISO.test(c ?? "") || c < windowStart(today, AAPOR_RECHECK_MONTHS);
};

// A result's groups in one fixed order (adults, registered voters, likely voters), never by number.
export const groupsOf = (r) => [...(r?.groups ?? [])].sort((a, z) => POPULATIONS.indexOf(a.population) - POPULATIONS.indexOf(z.population));

export const isCurrent = (r, today) => !!r?.fieldwork_end && r.fieldwork_end >= windowStart(today) && r.fieldwork_end <= today;

// The results to show for one official: current ones only, the latest per pollster (by end of
// fieldwork), in alphabetical order of pollster name so no result is placed first by its number.
export function latestPerPollster(results, official, today, pollsterName = (id) => id) {
  const best = new Map();
  for (const r of results ?? []) {
    if (r.official !== official || !isCurrent(r, today)) continue;
    const prev = best.get(r.pollster);
    if (!prev || r.fieldwork_end > prev.fieldwork_end) best.set(r.pollster, r);
  }
  return [...best.values()].sort((a, z) => pollsterName(a.pollster).localeCompare(pollsterName(z.pollster)));
}

// Every official with at least one result shown today, each with their results.
export function currentByOfficial(data, today) {
  const name = pollsterNamer(data);
  const ids = [...new Set((data?.results ?? []).map((r) => r.official))];
  return new Map(ids.map((id) => [id, latestPerPollster(data.results, id, today, name)]).filter(([, rs]) => rs.length));
}

export const pollsterNamer = (data) => {
  const m = new Map((data?.pollsters ?? []).map((p) => [p.id, p.name]));
  return (id) => m.get(id) ?? id;
};

// Results in the file whose fieldwork ended more than 12 months before `today`. The page already
// leaves them out; the weekly check lists them so the file gets tidied and refreshed.
export const staleResults = (data, today) => (data?.results ?? []).filter((r) => !isCurrent(r, today));

// Shape checks for the whole file. Returns a list of problems (empty when the file is fine).
export function validate(data) {
  const errs = [];
  if (!data || typeof data !== "object") return ["file is not an object"];
  const pollsters = new Map();
  const ti = data.aapor_ti ?? {};
  const members = new Set();
  for (const m of ti.members ?? []) {
    if (!m.name || !ISO.test(m.joined ?? "")) errs.push(`aapor_ti member needs a name and the date it joined: ${JSON.stringify(m)}`);
    members.add(m.name);
  }
  if (ti.checked != null && !ISO.test(ti.checked)) errs.push("aapor_ti.checked must be a date");
  if (ti.checked && !members.size) errs.push("aapor_ti.checked is set but the member list is empty");
  if (ti.checked && !/^https:\/\//.test(ti.list_url ?? "")) errs.push("aapor_ti.list_url must be an https link");
  for (const p of data.pollsters ?? []) {
    if (!p.id || !p.name) errs.push(`pollster without id or name: ${JSON.stringify(p)}`);
    if (!["gallup", "pew", "aapor-ti"].includes(p.basis)) errs.push(`pollster ${p.id}: basis must be gallup, pew or aapor-ti`);
    if (p.basis === "aapor-ti" && !ISO.test(p.aapor_checked ?? "")) errs.push(`pollster ${p.id}: aapor-ti membership needs the date it was checked`);
    // An aapor-ti pollster must appear on the recorded list, under the name as listed, and its check
    // date must be the list's. Gallup and Pew are named in the rule; they carry their listed name too.
    if (p.basis === "aapor-ti" && (!p.aapor_listed_as || !members.has(p.aapor_listed_as))) errs.push(`pollster ${p.id}: aapor_listed_as must match a name on the recorded AAPOR list`);
    if (p.basis === "aapor-ti" && ti.checked && p.aapor_checked !== ti.checked) errs.push(`pollster ${p.id}: aapor_checked must be the date the list was checked (${ti.checked})`);
    if (p.aapor_listed_as && members.size && !members.has(p.aapor_listed_as)) errs.push(`pollster ${p.id}: aapor_listed_as not on the recorded list`);
    if (!/^https:\/\//.test(p.methods_url ?? "")) errs.push(`pollster ${p.id}: methods_url must be an https link`);
    pollsters.set(p.id, p);
  }
  const seen = new Set();
  (data.results ?? []).forEach((r, i) => {
    const at = `result ${i} (${r.official}/${r.pollster} ${r.fieldwork_end})`;
    if (!(NON_MEMBER_OFFICIALS.includes(r.official) || BIOGUIDE.test(r.official ?? "") || STATE_GOV.test(r.official ?? ""))) errs.push(`${at}: official must be a bioguide ID, "congress", "president" or gov-xx`);
    if (!pollsters.has(r.pollster)) errs.push(`${at}: pollster not in the qualifying list`);
    // Question wording, sample size and margin are recorded as the pollster printed them: null
    // (shown as "not stated" / "Question wording not published") when the release has none.
    if (r.question != null && (typeof r.question !== "string" || !r.question.trim())) errs.push(`${at}: question must be the printed wording, or null when the release doesn't print it`);
    if (!ISO.test(r.fieldwork_start ?? "") || !ISO.test(r.fieldwork_end ?? "") || r.fieldwork_start > r.fieldwork_end) errs.push(`${at}: fieldwork dates missing or out of order`);
    if (!Array.isArray(r.groups) || !r.groups.length) errs.push(`${at}: groups (adults, registered voters, likely voters) missing`);
    const pops = new Set();
    for (const g of r.groups ?? []) {
      if (!POPULATIONS.includes(g.population)) errs.push(`${at}: population must be one of ${POPULATIONS.join(", ")}`);
      if (pops.has(g.population)) errs.push(`${at}: ${g.population} listed twice`);
      pops.add(g.population);
      if (g.sample_size != null && !(Number.isInteger(g.sample_size) && g.sample_size > 0)) errs.push(`${at}: ${g.population} sample_size must be a whole number, or null when not stated`);
      if (g.margin != null && !(typeof g.margin === "number" && g.margin > 0 && g.margin <= 15)) errs.push(`${at}: ${g.population} margin must be a number, or null when not stated`);
      if (g.margin_note != null && typeof g.margin_note !== "string") errs.push(`${at}: margin_note must be text as printed`);
      for (const k of ["approve", "disapprove"]) if (typeof g[k] !== "number" || g[k] < 0 || g[k] > 100) errs.push(`${at}: ${g.population} ${k} must be a percentage`);
      if (g.approve + g.disapprove > 101) errs.push(`${at}: ${g.population} approve + disapprove over 100`);
    }
    if (!/^https:\/\//.test(r.url ?? "")) errs.push(`${at}: url must be the pollster's own https release`);
    for (const l of r.extra_links ?? []) if (!l.label_en || !l.label_es || !/^https:\/\//.test(l.url ?? "")) errs.push(`${at}: extra_links need label_en, label_es and an https url`);
    if (!ISO.test(r.retrieved ?? "")) errs.push(`${at}: retrieved date missing`);
    const key = `${r.official}|${r.pollster}|${r.fieldwork_end}`;
    if (seen.has(key)) errs.push(`${at}: duplicate`);
    seen.add(key);
  });
  for (const [id, s] of Object.entries(data.series ?? {})) {
    if (!pollsters.has(s.pollster)) errs.push(`series ${id}: pollster not in the qualifying list`);
    if (!/^https:\/\//.test(s.source_url ?? "")) errs.push(`series ${id}: source_url missing`);
    let prev = "";
    for (const p of s.points ?? []) {
      if (!ISO.test(p.start ?? "") || !ISO.test(p.end ?? "") || p.start > p.end) errs.push(`series ${id} ${p.label}: dates`);
      if (p.start < prev) errs.push(`series ${id} ${p.label}: points must run oldest first`);
      prev = p.start;
      if (typeof p.approve !== "number" || typeof p.disapprove !== "number") errs.push(`series ${id} ${p.label}: numbers`);
    }
  }
  return errs;
}

// "2026 Oct 1-19", "2022 Nov 9-Dec 2", "1992 Mar 3", "2009 July 10-12": a date range as Gallup
// prints it in its trend tables, to ISO start and end dates. Used to build the trend series.
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function parseGallupDates(label) {
  const m = /^(\d{4}) ([A-Za-z]+)\.? (\d{1,2})(?:-(?:([A-Za-z]+)\.? )?(\d{1,2}))?$/.exec(label.replace(/\s*[\^#*]+\s*$/, "").trim());
  if (!m) return null;
  const y = Number(m[1]), m1 = MONTHS[m[2].slice(0, 3).toLowerCase()];
  const m2 = m[4] ? MONTHS[m[4].slice(0, 3).toLowerCase()] : m1;
  if (!m1 || !m2) return null;
  const y2 = m2 < m1 ? y + 1 : y; // "Dec 28-Jan 2" would cross a year
  const iso = (yy, mm, dd) => `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  return { start: iso(y, m1, Number(m[3])), end: iso(y2, m2, Number(m[5] ?? m[3])) };
}
