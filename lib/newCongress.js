// Who holds each seat in the 120th Congress, for /new-congress. The base is the file built from official
// lists before the first day (public/data/new-congress-120.json, scripts/data/new_congress.py). From the day
// the new terms begin, the member data (seat_holders) replaces it seat by seat, so each seat always has one
// answer and the totals always add up to 435 and 100.
export const NEXT = 120;
export const CONVENES = "2027-01-03";
export const CONVENES_AT = Date.parse("2027-01-03T17:00:00Z"); // noon Eastern
export const NON_VOTING = new Set(["AS", "DC", "GU", "MP", "PR", "VI"]);
export const MAJORITY = { house: 218, senate: 51 };

const key = (ch, s) => (ch === "house" ? `${s.state}-${Number(s.district ?? 0)}` : `${s.state}-c${s.class ?? s.senate_class}`);

// live: seat_holders rows with a name, or null before the first day (or when they can't be read).
// A House row counts once its term began with the new Congress; a senator's six-year term may be older.
export function buildSeats(doc, live = null) {
  const out = {};
  for (const ch of ["house", "senate"]) {
    const rows = (live ?? []).filter((r) => r.chamber === ch && r.seat_status === "serving"
      && r.end_date > CONVENES && (ch === "senate" || r.start_date >= CONVENES));
    const now = new Map(rows.map((r) => [key(ch, r), r]));
    // Most of the chamber's new terms are in: a seat without one is vacant or its member isn't sworn in yet.
    const complete = ch === "house" ? rows.length >= 400 : rows.length >= 95;
    const before = new Set(doc.previous[ch].map((p) => p.id).filter(Boolean));
    out[ch] = doc[ch].seats.map((s) => {
      const r = now.get(key(ch, s));
      const seat = { ...s, chamber: ch, senate_class: s.class };
      // A note about the listed senator (e.g. governor-elect) goes when someone else holds the seat.
      if (r) Object.assign(seat, { name: r.name ?? s.name, party: r.party, id: r.bioguide_id, how: "record", note: r.bioguide_id === s.id ? s.note : undefined });
      else if (complete) Object.assign(seat, { name: null, party: null, id: null, how: "vacant", note: undefined });
      seat.status = !seat.name ? "open" : seat.id && before.has(seat.id) ? "returning" : "arriving";
      return seat;
    });
  }
  return out;
}

// Members of a chamber on the last day who have no seat in it in the new Congress. `to`: the seat they take
// in the other chamber, if any. The holder of a seat we can't confirm isn't listed as leaving.
export function leaving(doc, seats, ch) {
  const other = ch === "house" ? "senate" : "house";
  const stay = new Set(seats[ch].map((s) => s.id).filter(Boolean));
  const unknown = new Set(seats[ch].filter((s) => s.how === "unconfirmed").map((s) => key(ch, s)));
  return doc.previous[ch].filter((p) => p.id && !stay.has(p.id) && !unknown.has(key(ch, p)))
    .map((p) => ({ ...p, chamber: ch, senate_class: p.class, to: seats[other].find((s) => s.id === p.id) ?? null }));
}

// The seat a returning member held before, when its district number changed (new lines, or another seat).
export function movedFrom(doc, seat) {
  const was = seat.chamber === "house" && seat.status === "returning" ? doc.previous.house.find((p) => p.id === seat.id) : null;
  return was && Number(was.district) !== Number(seat.district) ? was.district : null;
}

const PARTY_ORDER = ["Democrat", "Independent", "Republican"]; // alphabetical
// [[party, seats], ...] in alphabetical order, voting seats only, and the seats with no name.
export function tally(list) {
  const n = new Map();
  let open = 0;
  for (const s of list) {
    if (NON_VOTING.has(s.state)) continue;
    if (!s.name) open++; else n.set(s.party, (n.get(s.party) ?? 0) + 1);
  }
  const at = (p) => (PARTY_ORDER.includes(p) ? PARTY_ORDER.indexOf(p) : 9);
  return { parties: [...n].sort((a, z) => at(a[0]) - at(z[0]) || a[0].localeCompare(z[0])), open, total: [...n.values()].reduce((a, b) => a + b, 0) + open };
}
export function majority(t, ch) {
  const top = t.parties.find(([, n]) => n >= MAJORITY[ch]);
  return top ? { party: top[0], seats: top[1], over: top[1] - MAJORITY[ch] } : null;
}

// Every state and territory with seats, how many of its seats have someone new, and how many it has.
export function byState(seats) {
  const m = new Map();
  for (const s of [...seats.house, ...seats.senate]) {
    const x = m.get(s.state) ?? { state: s.state, seats: 0, arriving: 0 };
    x.seats++;
    if (s.status === "arriving") x.arriving++;
    m.set(s.state, x);
  }
  return [...m.values()];
}
