// Supreme Court rulings on the site: labels and small helpers shared by /court, the case page and
// the justice record. Plain JS (no React) so tests can import it. Every label is the same for every
// justice; positions come from the Court's own line of who wrote and who joined.
import { tr } from "./lang.js";

export const termLabel = (term) => tr(`October Term ${term}`, `Período de octubre de ${term}`);
export const termSpan = (term) => `${term}–${String(term + 1).slice(2)}`;

// The October Term in progress on a date (a term begins the first Monday in October).
export const currentTerm = (d = new Date()) => (d.getUTCMonth() >= 9 ? d.getUTCFullYear() : d.getUTCFullYear() - 1);

// The October Term a decision date falls in (a term begins in October; the same rule as currentTerm).
export const termOfDecision = (decided) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(decided ?? ""));
  return m ? (Number(m[2]) >= 10 ? Number(m[1]) : Number(m[1]) - 1) : null;
};

// One row per decision. The stored data can hold the same decision under two terms (a term's list
// page was once served another term's rows), so rows are matched on docket and decision date and
// the copy whose stored term is the term the decision date falls in is kept. Each row gets `listTerm`,
// the term to group it under: the term its date falls in, or the stored term when there is no date.
// `term` is left as stored, because case page addresses use it.
export function uniqueDecisions(rows) {
  const best = new Map();
  for (const r of rows ?? []) {
    const listTerm = termOfDecision(r.decided) ?? r.term;
    const key = `${r.docket}|${r.decided ?? ""}`;
    const seen = best.get(key);
    if (!seen || (r.term === listTerm && seen.term !== listTerm)) best.set(key, { ...r, listTerm });
  }
  return [...best.values()]; // a Map keeps each decision at the place it first appeared, so the list order holds
}

export const casePath = (c) => `/court/${c.term}/${encodeURIComponent(c.docket)}`;
export const justicePath = (key) => `/court/justice/${key}`;
export const docketUrl = (docket) => `https://www.supremecourt.gov/search.aspx?filename=/docket/docketfiles/html/public/${encodeURIComponent(docket)}.html`;
export const listUrl = (term) => `https://www.supremecourt.gov/opinions/slipopinion/${String(term).slice(2)}`;

// Positions, worded the same for everyone.
export const POSITION_LABEL = {
  majority: ["Joined the Court's opinion", "Se unió a la opinión de la Corte"],
  concurring: ["Joined the Court's opinion and concurred", "Se unió a la opinión de la Corte y concurrió"],
  concurring_in_judgment: ["Concurred in the judgment only", "Concurrió solo en el fallo"],
  concurring_dissenting: ["Dissented in part", "Disintió en parte"],
  dissenting: ["Dissented", "Disintió"],
  no_part: ["Took no part", "No participó"],
};
export const positionLabel = (p) => tr(...(POSITION_LABEL[p] ?? [p, p]));
export const MAJORITY_SIDE = new Set(["majority", "concurring", "concurring_in_judgment"]);

export const KIND_LABEL = {
  court: ["Opinion of the Court", "Opinión de la Corte"],
  per_curiam: ["Opinion of the Court (per curiam, unsigned)", "Opinión de la Corte (per curiam, sin firma)"],
  concurrence: ["Concurring opinion", "Opinión concurrente"],
  concur_judgment: ["Opinion concurring in the judgment", "Opinión concurrente en el fallo"],
  concur_part: ["Opinion concurring in part", "Opinión concurrente en parte"],
  concur_part_judgment: ["Opinion concurring in part and in the judgment", "Opinión concurrente en parte y en el fallo"],
  concur_dissent_in_part: ["Opinion concurring in part and dissenting in part", "Opinión concurrente en parte y disidente en parte"],
  dissent: ["Dissenting opinion", "Opinión disidente"],
  statement: ["Statement", "Declaración"],
};
export const kindLabel = (k) => tr(...(KIND_LABEL[k] ?? [k, k]));

// Roster from public/data/justices.json: key -> {name, title, nominated_by, seated}
export function rosterMap(file) {
  const m = new Map();
  for (const j of [...(file?.justices ?? []), ...(file?.former ?? [])]) {
    const key = j.name.replace(/,?\s+Jr\.?$/, "").trim().split(/\s+/).pop().toLowerCase().replace(/[’']/g, "");
    m.set(key, j);
  }
  return m;
}
export const surname = (j, key) => (j?.name ?? key).replace(/,?\s+Jr\.?$/, "").trim().split(/\s+/).pop();
const esTitle = (j) => (/^la /.test(j?.es_noun ?? "") ? "Magistrada" : "Magistrado");
export const justiceTitle = (j, key) => (j?.title === "chief" ? tr(`Chief Justice ${surname(j, key)}`, `Presidente de la Corte ${surname(j, key)}`) : tr(`Justice ${surname(j, key)}`, `${esTitle(j)} ${surname(j, key)}`));

// Vote split label from stored counts: "6–3"; a partial dissent counts on the dissent side.
export function splitLabel(c) {
  if (c?.vote_majority == null) return null;
  return `${c.vote_majority}–${(c.vote_dissent ?? 0) + (c.vote_partial ?? 0)}`;
}
export function splitNote(c) {
  if (!c?.vote_partial) return null;
  return tr(`${c.vote_partial} of them dissented in part`, `${c.vote_partial} de ellos disintió en parte`);
}

// Counts for one justice's record from their positions and opinions. Only counts, no scores.
export function justiceCounts(positions, opinions, key) {
  const c = { cases: 0, majority_side: 0, majority: 0, concurring: 0, concurring_in_judgment: 0, concurring_dissenting: 0, dissenting: 0, no_part: 0, wrote_court: 0, wrote: {} };
  for (const p of positions) {
    c.cases++;
    c[p.position] = (c[p.position] ?? 0) + 1;
    if (MAJORITY_SIDE.has(p.position)) c.majority_side++;
  }
  for (const o of opinions) {
    if (!o.authors?.includes(key)) continue;
    if (o.kind === "court") c.wrote_court++;
    else c.wrote[o.kind] = (c.wrote[o.kind] ?? 0) + 1;
  }
  c.participated = c.cases - c.no_part;
  return c;
}

// The Constitution parts a case's syllabus names, as /constitution anchors -> short labels.
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII"];
export function constitutionRefLabel(id) {
  let m;
  if ((m = /^amend(\d+)$/.exec(id))) return tr(`Amendment ${ROMAN[+m[1]]}`, `Enmienda ${ROMAN[+m[1]]}`);
  if ((m = /^art(\d)-s(\d+)$/.exec(id))) return tr(`Article ${ROMAN[+m[1]]}, Section ${m[2]}`, `Artículo ${ROMAN[+m[1]]}, Sección ${m[2]}`);
  if ((m = /^art(\d)$/.exec(id))) return tr(`Article ${ROMAN[+m[1]]}`, `Artículo ${ROMAN[+m[1]]}`);
  return id;
}
