// Helpers for the /trades page. Plain JS so tests can import them.
// Stock trades are disclosed as dollar ranges, never exact amounts, so every total is a range:
// the sum of the lower bounds to the sum of the upper bounds. A range with no upper limit
// ("Over $1,000,000") makes the upper bound unknown, and the total says so.
// Use of this data is limited by 5 U.S.C. § 13107; nothing here prices or scores trades.

// Add ranges: [{ min, max }] (max null = no stated upper limit; open counts those rows).
// Returns { min, max, open }; max is null when any row has no upper limit.
export function addRanges(rows) {
  let min = 0, max = 0, open = 0;
  for (const r of rows) {
    min += Number(r.min ?? 0);
    if (r.max == null) open += 1; else max += Number(r.max);
  }
  return { min, max: open ? null : max, open };
}

// The STOCK Act's outer limit: reported no later than 45 days after the transaction
// (5 U.S.C. § 13105(l)). A trade counts as late only when its days-to-file is over 45 and it
// first appeared in an original filing: an amended filing's date can reflect a correction.
export const LATE_AFTER_DAYS = 45;
export const isLate = (t) => t.days_to_file != null && t.days_to_file > LATE_AFTER_DAYS && !t.is_amendment;
export const lateCount = (trades) => trades.filter(isLate).length;

const iso = (d) => d.toISOString().slice(0, 10);
// Periods by transaction date as filed. Bounded ones stop at today: a date after today is
// a filing error and is counted only under "All on record".
export function periodBounds(id, today = new Date()) {
  const y = today.getUTCFullYear();
  const to = iso(today);
  switch (id) {
    case "year": return { from: `${y}-01-01`, to };
    case "12m": {
      const d = new Date(today); d.setUTCFullYear(y - 1); d.setUTCDate(d.getUTCDate() + 1);
      return { from: iso(d), to };
    }
    case "119": return { from: "2025-01-03", to };
    default: return { from: null, to: null };
  }
}
export const PERIODS = [
  { id: "year", en: "This year", es: "Este año" },
  { id: "12m", en: "Last 12 months", es: "Últimos 12 meses" },
  { id: "119", en: "119th Congress", es: "Congreso 119" },
  { id: "all", en: "All on record", es: "Todo lo registrado" },
];

// Dollar text for a range. min/max in dollars; max null = no stated upper limit.
export function rangeText({ min, max, open = 0 }, fmt = (n) => `$${Math.round(n).toLocaleString("en-US")}`, words = { atLeast: "at least" }) {
  if (min == null) return "";
  if (max == null) return `${words.atLeast} ${fmt(min)}`;
  return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
}

// Sort rows by a key; ties (and the default) by name, so order never depends on the data's order.
// get(row) returns a number, string or null; nulls sort last in either direction.
export function sortRows(rows, get, dir, nameOf) {
  const sign = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = get(a), y = get(b);
    if (x == null && y != null) return 1;
    if (y == null && x != null) return -1;
    const c = typeof x === "string" || typeof y === "string" ? String(x ?? "").localeCompare(String(y ?? "")) : (x ?? 0) - (y ?? 0);
    return c ? c * sign : nameOf(a).localeCompare(nameOf(b));
  });
}
