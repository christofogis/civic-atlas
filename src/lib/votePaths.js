// Paths for the vote pages and the member-on-one-bill page. A roll call's page is
// /vote/<chamber>/<congress>/<session>/<roll number>, the same four parts as its vote_id in the
// database ("house-119-1-17" -> /vote/house/119/1/17), so a link can be read and rebuilt by hand.
// Pure functions, so Node tests can import them.

const CHAMBERS = new Set(["house", "senate"]);
const BILL_TYPES = new Set(["hr", "s", "hres", "sres", "hjres", "sjres", "hconres", "sconres"]);

const q = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== "" && v !== false).map(([k, v]) => [k, String(v)])).toString();
  return s ? `?${s}` : "";
};

// "house-119-1-17" -> { chamber: "house", congress: 119, session: 1, roll: 17 }, or null.
export function parseVoteId(id) {
  const m = /^(house|senate)-(\d{2,3})-([1-3])-(\d{1,5})$/.exec(String(id ?? ""));
  return m ? { chamber: m[1], congress: Number(m[2]), session: Number(m[3]), roll: Number(m[4]) } : null;
}

// The four URL parts (strings) -> the same object, or null when any part isn't valid.
export function parseVoteParams({ chamber, congress, session, roll } = {}) {
  const ch = String(chamber ?? "").toLowerCase();
  const [c, s, r] = [congress, session, roll].map((x) => (/^\d{1,5}$/.test(String(x ?? "")) ? Number(x) : NaN));
  if (!CHAMBERS.has(ch) || !(c >= 1 && c <= 999) || ![1, 2, 3].includes(s) || !(r >= 1)) return null;
  return { chamber: ch, congress: c, session: s, roll: r };
}

export const voteIdOf = ({ chamber, congress, session, roll }) => `${chamber}-${congress}-${session}-${roll}`;

// A vote's page from a row with vote_id, or with chamber, congress, session and roll_number.
export function votePath(v) {
  const p = v?.vote_id ? parseVoteId(v.vote_id) : (v?.chamber ? { chamber: v.chamber, congress: v.congress, session: v.session, roll: v.roll_number ?? v.roll } : null);
  return p ? `/vote/${p.chamber}/${p.congress}/${p.session}/${p.roll}` : "/votes";
}

// The all-roll-calls search. params: chamber, congress, from, to (YYYY-MM-DD), outcome, area, q.
export const votesPath = (params = {}) => `/votes${q(params)}`;

// One member's record on one bill: /member/S000148/bill/119/sjres/221.
export const memberBillPath = (bioguide, b) => `/member/${bioguide}/bill/${b.congress ?? b.bill_congress}/${b.bill_type ?? b.type}/${b.number ?? b.bill_number}`;

// The same, from the URL parts, or null when invalid.
export function parseMemberBillParams({ bioguide, congress, type, number } = {}) {
  const t = String(type ?? "").toLowerCase();
  const c = /^\d{2,3}$/.test(String(congress ?? "")) ? Number(congress) : NaN;
  const n = /^\d{1,5}$/.test(String(number ?? "")) ? Number(number) : NaN;
  if (!/^[A-Z]\d{6}$/.test(String(bioguide ?? "")) || !BILL_TYPES.has(t) || !(c >= 1) || !(n >= 1)) return null;
  return { bioguide, congress: c, bill_type: t, number: n };
}
