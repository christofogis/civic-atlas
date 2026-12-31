// Bill milestones from a Bill Status action list. Uses the Library of Congress action codes
// (sourceSystem code 9), which are the same in both chambers:
//   1000 introduced · 5000/14000 reported · 8000/9000 House passed/failed ·
//   17000/18000 Senate passed/failed · 28000 presented to President · 31000 vetoed ·
//   36000 became law
const CODES = {
  5000: "reported_date", 14000: "reported_date",
  8000: "passed_house_date", 9000: "failed_house_date",
  17000: "passed_senate_date", 18000: "failed_senate_date",
  28000: "presented_date", 31000: "vetoed_date", 36000: "became_law_date",
};

export function billProgress(actions, laws) {
  const out = Object.fromEntries(Object.values(CODES).map((k) => [k, null]));
  for (const a of actions ?? []) {
    if (String(a?.sourceSystem?.code ?? "") !== "9") continue;
    // Private laws carry another code; the printed action is the same in form (H.R. 3377, H.R. 7194).
    const field = /^Became Private Law/i.test(String(a.text ?? "").trim()) ? "became_law_date" : CODES[Number(a.actionCode)];
    const day = String(a.actionDate ?? "").slice(0, 10);
    if (!field || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    // 36000 marks "Signed by President." and later "Became Public Law No: …". A bill becomes law when the
    // President signs it (Art. I, §7); Congress.gov posts "Became Public Law" only once the law number is
    // assigned, often days later (#90: the farm bill, signed Dec 23, 2026). So the signature counts, dated
    // the day signed; the law number follows when assigned. Other 36000 wording (e.g. signed by the
    // President of the Senate or pro tempore) does not.
    if (field === "became_law_date" && !/Became (Public|Private) Law|^Signed by President\.?$/i.test(String(a.text).trim())) continue;
    if (!out[field] || day < out[field]) out[field] = day;
  }
  const law = (Array.isArray(laws) ? laws : laws ? [laws] : [])[0];
  out.law_number = law?.number ? `${law.type ?? "Public Law"} ${law.number}` : null;
  return out;
}

// The steps shown on a bill page are built from these fields in lib/billTrack.js.

export const PROGRESS_FIELDS = [...new Set(Object.values(CODES))];

// Actions on the Congress.gov API (Library of Congress codes, as above) plus the chamber clerks' own
// entries, which show a veto hours or days before the LoC code is added: the House floor entries on a
// veto message ("...VETO MESSAGE...", "the objections of the President to H.R. 185..."), dated the day
// the message was read. These words appear only once a bill has been vetoed.
export function fastProgress(actions) {
  const out = billProgress(actions);
  delete out.law_number;
  for (const a of actions ?? []) {
    const day = String(a?.actionDate ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const text = String(a?.text ?? "");
    if (/^Vetoed by President|VETO MESSAGE|objections of the President/i.test(text) && (!out.vetoed_date || day < out.vetoed_date)) out.vetoed_date = day;
    if (/^Presented to President/i.test(text) && (!out.presented_date || day < out.presented_date)) out.presented_date = day;
  }
  return out;
}

// The daily bulk files can be older than what the hourly job already stored. Never let an older file
// take a milestone away or move the latest action back: keep a stored date when the file has none,
// and the stored latest action when it is later.
export function keepNewer(row, stored) {
  if (!stored) return row;
  const out = { ...row };
  for (const f of PROGRESS_FIELDS) if (!out[f] && stored[f]) out[f] = stored[f];
  if (stored.latest_action_date && (!out.latest_action_date || stored.latest_action_date > out.latest_action_date)) {
    out.latest_action_date = stored.latest_action_date;
    out.latest_action_text = stored.latest_action_text;
  }
  return out;
}
