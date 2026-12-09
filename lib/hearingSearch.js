// Filters of the /hearings index: read from the URL, checked, and turned into pieces of a database
// query. Pure functions, so the rules are tested (test/hearingSearch.test.js).

export const PAGE = 25;
export const TYPES = ["hearing", "markup", "meeting"];

const ID = /^[HSJ][A-Z]{3}(\d{2})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// params: URLSearchParams (or anything with .get). Invalid values are dropped, never guessed at.
export function parseHearingParams(params) {
  const get = (k) => (params.get(k) ?? "").trim();
  const day = (k) => (DAY.test(get(k)) && !Number.isNaN(Date.parse(`${get(k)}T00:00:00Z`)) ? get(k) : "");
  const page = parseInt(get("page"), 10);
  return {
    committee: ID.test(get("committee")) ? get("committee") : "",
    member: /^[A-Z]\d{6}$/.test(get("member")) ? get("member") : "",
    chamber: ["house", "senate"].includes(get("chamber")) ? get("chamber") : "",
    congress: /^\d{3}$/.test(get("congress")) ? Number(get("congress")) : 0,
    type: TYPES.includes(get("type")) ? get("type") : "",
    from: day("from"),
    to: day("to"),
    witness: get("witness").slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

// An ILIKE pattern that matches the text literally: % and _ typed by the visitor are escaped.
export const likePattern = (q) => `%${String(q).trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// Midnight Eastern at the start of an ISO date ("2026-03-08"), as an instant. Meeting times are Eastern.
export function etMidnight(day) {
  for (const offset of ["-04:00", "-05:00"]) {
    const t = new Date(`${day}T00:00:00${offset}`);
    const back = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
    if (back.startsWith(`${day}`) && /(, |\s)00:00$/.test(back)) return t;
  }
  return new Date(`${day}T00:00:00-05:00`);
}

// The day after an ISO date, for an inclusive "to" bound.
export function nextDay(day) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Committee codes whose meetings count for a committee: the committee itself and its subcommittees
// (a subcommittee's code starts with its parent's four letters).
export const committeeFamily = (code, all = []) => {
  const base = String(code).slice(0, 4);
  return [...new Set([code, ...(String(code).length === 4 ? all.filter((c) => String(c).startsWith(base)) : [])])];
};

// Meeting type filter -> words in Congress.gov's "type" field ("Hearing", "Markup", "Meeting"; business meetings
// are "Meeting"). Returns an ILIKE pattern.
export const typePattern = (t) => (t ? `%${t}%` : "");
