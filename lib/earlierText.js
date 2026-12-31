// Was a vote taken on text that the other chamber later changed? One bill number can carry two different
// bills: the House passed H.R. 6703 as the Lower Health Care Premiums for All Americans Act (216-211,
// Dec 17, 2025); a year later the Senate replaced its text with the America the Beautiful Act. A vote must
// never be shown as a vote on words written after it.
// Fixed rule, from GovInfo's text versions: the other chamber's engrossed amendment ("eas" for the Senate,
// "eah" for the House) is dated after the day of the vote. rows: bill_text_versions of those two kinds.
const etDay = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts));
export const AMENDED_CODES = ["eas", "eah"];
const key = (c, t, n) => `${c}-${String(t).toLowerCase()}-${n}`;

export function amendedMap(rows) {
  const m = new Map();
  for (const r of rows ?? []) {
    if (!r.version_date) continue;
    const k = key(r.congress, r.bill_type, r.number), x = m.get(k) ?? {};
    const ch = r.version_code === "eas" ? "senate" : "house";
    if (!x[ch] || r.version_date > x[ch]) x[ch] = r.version_date;
    m.set(k, x);
  }
  return m;
}
// { chamber, date } of the later amendment, or null.
export function changedAfter(v, map) {
  if (!v?.voted_at || !v.bill_number) return null;
  const x = map?.get(key(v.bill_congress ?? v.congress, v.bill_type, v.bill_number));
  const other = v.chamber === "house" ? "senate" : "house";
  return x?.[other] && x[other] > etDay(v.voted_at) ? { chamber: other, date: x[other] } : null;
}

// The House often agrees to the Senate's changes through a resolution, so the recorded vote on the new
// text sits under an H.Res. number ("Providing for the concurrence by the House in the Senate amendment
// to H.R. 6703, with amendments", 408-15). Returns the bill that vote was on, or null. The clerk's own
// title decides; a rule that only sets up debate, or covers several bills, doesn't count.
export const CONCURRENCE_LIKE = "Providing for the concurrence by the House in the Senate%";
export function concurrenceBill(v) {
  if (v?.chamber !== "house" || v.bill_type !== "hres" || /previous question/i.test(v.question ?? "")) return null;
  const m = String(v.description ?? "").match(/^Providing for the concurrence by the House in the Senate amendments? to (H\.\s?R\.|H\.\s?J\.\s?Res\.|S\.\s?J\.\s?Res\.|S\.)\s?(\d+)\b/i);
  return m ? { congress: Number(v.bill_congress ?? v.congress), bill_type: m[1].replace(/[.\s]/g, "").toLowerCase(), number: Number(m[2]) } : null;
}
