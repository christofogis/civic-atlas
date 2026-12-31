// Every title a bill carries in GovInfo Bill Status (official, short, popular, display), stored as
// published, and acronyms derived from them by one fixed rule so a search for the initials news
// outlets use ("BAAJA") finds the bill. Only official titles feed the rule; no hand-entered or media
// nicknames. /methods#bill-titles describes it.

// Small words skipped when taking initials. "Act" is kept: news acronyms usually include it.
export const SMALL_WORDS = new Set(["a", "an", "and", "for", "in", "of", "on", "the", "to"]);
const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "");

// Acronyms from one title: the initials of its words (small words skipped, a closing "of 2026"
// dropped), and the same without a final "Act". Only 3 letters or more, upper case.
// "Bipartisan American Affordability and Jobs Act of 2026" -> ["BAAJA", "BAAJ"].
export function titleAcronyms(title) {
  const t = fold(title).trim().replace(/[\s,]+of\s+\d{4}\s*\.?$/i, "");
  const words = t.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+/u, "")).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  const kept = words.filter((w) => !SMALL_WORDS.has(w.toLowerCase().replace(/[^\p{L}]/gu, "")));
  const initials = kept.map((w) => w[0].toUpperCase());
  const out = [initials.join("")];
  if (/^act\b/i.test(kept.at(-1) ?? "")) out.push(initials.slice(0, -1).join(""));
  return [...new Set(out.filter((a) => a.length >= 3))];
}

// Which titles the acronym rule reads: short titles (not those "for portions of this bill", which
// name the parts of a larger bill), popular titles, and the display title when it is a name rather
// than one of the official titles.
export function acronymSource(titleType, title, officialTitles = []) {
  const type = String(titleType ?? "");
  if (/^short title/i.test(type)) return !/portions/i.test(type);
  if (/^popular title/i.test(type)) return true;
  if (/^display title/i.test(type)) {
    const t = String(title ?? "").trim().toLowerCase();
    return !officialTitles.some((o) => String(o ?? "").trim().toLowerCase() === t);
  }
  return false;
}

// Title items from a parsed Bill Status <titles> list -> rows for bill_titles, in file order.
const str = (v) => (v == null || v === "" ? null : String(v).trim() || null);
export function titleRows(items, { congress, bill_type, number }) {
  const list = (items ?? []).map((t) => ({ type: str(t?.titleType), title: str(t?.title), t })).filter((x) => x.type && x.title);
  const official = list.filter((x) => /^official title/i.test(x.type)).map((x) => x.title);
  return list.map((x, seq) => {
    const acr = acronymSource(x.type, x.title, official) ? titleAcronyms(x.title) : [];
    return {
      congress, bill_type, number, seq,
      title_type: x.type,
      title: x.title,
      chamber: str(x.t.chamberName) ?? str(x.t.chamberCode),
      version: str(x.t.billTextVersionName),
      acronyms: acr.length ? acr.join(" ") : null,
    };
  });
}

// The name a bill is headed by everywhere: Congress.gov's current name (bills.name, set only when its
// display title is a name rather than an official title), else the short title stored at introduction,
// else the official title.
export function billName(b) {
  return b?.name || b?.short_title || b?.title || null;
}

// Initials shown after the heading name on the bill page, e.g. "BAAJA" for "Bipartisan American
// Affordability and Jobs Act of 2026". Fixed rule, not an official name: the first acronym (with "Act")
// of the name's own title row, 3-8 letters, and only when the name isn't already short or acronym-like
// (its first word all capitals, or 3 words or fewer besides a closing "of YEAR"). rows = bill_titles rows.
export function headingInitials(name, rows) {
  const n = String(name ?? "").trim();
  if (!n) return null;
  const key = n.toLowerCase();
  const row = (rows ?? []).find((r) => String(r.title ?? "").trim().toLowerCase() === key && r.acronyms);
  const first = row ? String(row.acronyms).split(/\s+/)[0] : null;
  if (!first || !/^[A-Z]{3,8}$/.test(first)) return null;
  const words = n.replace(/[\s,]+of\s+\d{4}\s*\.?$/i, "").split(/\s+/).filter(Boolean);
  if (words.length <= 3) return null;
  const w0 = words[0].replace(/[^\p{L}]/gu, "");
  if (w0.length > 1 && w0 === w0.toUpperCase()) return null;
  return first;
}

// Other names for the bill page's "Also known as": short and popular titles (and a name-like display
// title), as published, without repeats or the title already shown as the heading.
export function otherNames(rows, shown) {
  const seen = new Set([String(shown ?? "").trim().toLowerCase()]);
  const official = (rows ?? []).filter((r) => /^official title/i.test(r.title_type)).map((r) => r.title);
  const out = [];
  for (const r of rows ?? []) {
    if (!acronymSource(r.title_type, r.title, official)) continue;
    const k = String(r.title).trim().toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r.title);
  }
  return out;
}

// The typed text read as one acronym (a single word of 3–12 letters), upper case; otherwise null.
export function acronymQuery(q) {
  const m = /^\s*([A-Za-z]{3,12})\s*$/.exec(String(q ?? ""));
  return m ? m[1].toUpperCase() : null;
}

// For a search result from search_bill_titles: the name that matched, when it isn't the title the
// row already shows (another short, popular or display title), and the acronym that matched, if any.
export function matchedName(b) {
  const shown = String(billName(b) ?? "").trim().toLowerCase();
  const named = /^(short|popular|display|heading)/i.test(b?.matched_type ?? "");
  const other = named && b?.matched_title && String(b.matched_title).trim().toLowerCase() !== shown ? b.matched_title : null;
  return other || b?.acronym ? { title: other, acronym: b?.acronym ?? null } : null;
}
