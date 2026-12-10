// Three parts of a Bill Status file, read as published (GovInfo Bill Status XML):
//   <cboCostEstimates>  CBO publications listed on the bill: pubDate, title, url, description
//   <committeeReports>  report citations only ("H. Rept. 119-106,Book 1"): no date and no link in the file
//   <relatedBills>      the other bill (congress, type, number, title, latest action) and, for each,
//                       relationshipDetails: [{ type: "Identical bill", identifiedBy: "CRS" }]
// Nothing is grouped, ranked or reworded; relationship labels are kept exactly as printed (the file
// itself prints both "Procedurally related" and "Procedurally-related"). /methods#bill-extras describes it.

const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const str = (v) => (v == null || v === "" ? null : String(v).trim() || null);

const TYPES = ["hr", "s", "hjres", "sjres", "hconres", "sconres", "hres", "sres"];
const SLUG = {
  hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution",
  hjres: "house-joint-resolution", sjres: "senate-joint-resolution",
  hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution",
};
const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
export const congressBillUrl = (c, t, n) => `https://www.congress.gov/bill/${ordinal(c)}-congress/${SLUG[t]}/${n}`;

// Some titles arrive escaped twice (CBO titles carry "&amp;#039;"): the XML parser removes one level,
// this removes what is left. One pass, so it never decodes more than the text says.
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function entities(s) {
  if (s == null) return null;
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const cp = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(cp) && cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}
const text = (v) => { const s = entities(str(v)); return s ? s.trim() || null : null; };

// CBO prints publication times in UTC ("2025-06-29T03:29:00Z"); its pages date them in Washington time.
export function easternDate(iso) {
  const s = str(iso);
  if (!s) return null;
  if (!/T/.test(s)) return s.slice(0, 10);
  const t = new Date(s);
  if (Number.isNaN(t.getTime())) return s.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
}

export function cboRows(items, key) {
  return list(items).map((it) => ({ title: text(it.title), url: str(it.url), pub: it.pubDate, d: text(it.description) }))
    .filter((x) => x.title && x.url)
    .map((x, i) => ({ ...key, seq: i, pub_date: easternDate(x.pub), title: x.title, url: x.url, description: x.d }));
}

// "H. Rept. 119-106,Book 1" -> house, 119, 106. The page link is built from those three numbers only
// (the part or book stays in the citation as printed); null when the citation isn't in that shape.
export const REPORT_RE = /^\s*(H|S)\.\s*Rept\.\s*(\d{2,3})\s*-\s*(\d+)/i;
export function reportUrl(chamber, congress, number) {
  return `https://www.congress.gov/congressional-report/${ordinal(congress)}-congress/${chamber}-report/${number}`;
}
export function reportRows(items, key) {
  const seen = new Set();
  const out = [];
  for (const it of list(items)) {
    const citation = text(it?.citation);
    if (!citation || seen.has(citation)) continue;
    seen.add(citation);
    const m = REPORT_RE.exec(citation);
    const chamber = m ? (m[1].toUpperCase() === "H" ? "house" : "senate") : null;
    out.push({
      ...key, seq: out.length, citation, report_chamber: chamber,
      report_congress: m ? parseInt(m[2], 10) : null, report_number: m ? parseInt(m[3], 10) : null,
      url: m ? reportUrl(chamber, parseInt(m[2], 10), parseInt(m[3], 10)) : null,
    });
  }
  return out;
}

export function relatedRows(items, key) {
  const out = [];
  for (const it of list(items)) {
    const type = String(it?.type ?? "").toLowerCase();
    const related_congress = parseInt(it?.congress, 10), related_number = parseInt(it?.number, 10);
    if (!TYPES.includes(type) || !related_congress || !related_number) continue;
    const seen = new Set();
    const relationships = list(it.relationshipDetails?.item).map((r) => ({ type: text(r?.type), identified_by: text(r?.identifiedBy) }))
      .filter((r) => r.type && !seen.has(`${r.type}|${r.identified_by}`) && seen.add(`${r.type}|${r.identified_by}`));
    out.push({
      ...key, seq: out.length, related_congress, related_type: type, related_number,
      title: text(it.title), latest_action_date: str(it.latestAction?.actionDate)?.slice(0, 10) ?? null,
      latest_action_text: text(it.latestAction?.text), relationships,
    });
  }
  return out;
}

// Everything a bill's three parts give, as rows for replace_bill_extras.
export function billExtras(b, key) {
  return {
    cbo: cboRows(b.cboCostEstimates?.item, key),
    reports: reportRows(b.committeeReports?.committeeReport, key),
    related: relatedRows(b.relatedBills?.item, key),
  };
}
