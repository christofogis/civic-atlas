// Stages for the bills list: each bill falls in exactly one, by the furthest milestone dated in the
// record (the same milestone dates lib/billTrack.js reads). Listed furthest along first. Each stage
// is also a set of null/not-null tests on those dates, so the list can ask the database for one
// stage at a time on the existing indexes.

// [column, true = has a date, false = no date]; `when` must all hold, and `any` (optional) at least one.
const NONE = (...cols) => cols.map((c) => [c, false]);
export const STAGES = [
  { key: "law", en: "Became law", es: "Se convirtió en ley", when: [["became_law_date", true]] },
  { key: "vetoed", en: "Vetoed", es: "Vetado",
    note: { en: "Includes vetoes both chambers have overridden: those became law and move to Became law when the record adds the law number.", es: "Incluye vetos que ambas cámaras anularon: esos se convirtieron en ley y pasan a Se convirtió en ley cuando el registro agrega el número de ley." },
    when: [...NONE("became_law_date"), ["vetoed_date", true]] },
  { key: "president", en: "Sent to the President", es: "Enviado al Presidente",
    when: [...NONE("became_law_date", "vetoed_date"), ["presented_date", true]] },
  { key: "both", en: "Passed both chambers", es: "Aprobado por ambas cámaras",
    note: { en: "Not yet sent to the President.", es: "Todavía no se ha enviado al Presidente." },
    when: [...NONE("became_law_date", "vetoed_date", "presented_date"), ["passed_house_date", true], ["passed_senate_date", true]] },
  { key: "senate", en: "Passed the Senate", es: "Aprobado por el Senado",
    note: { en: "Not passed by the House. Includes Senate resolutions, which need only the Senate.", es: "No aprobado por la Cámara. Incluye resoluciones del Senado, que solo necesitan al Senado." },
    when: [...NONE("became_law_date", "vetoed_date", "presented_date", "passed_house_date"), ["passed_senate_date", true]] },
  { key: "house", en: "Passed the House", es: "Aprobado por la Cámara",
    note: { en: "Not passed by the Senate. Includes House resolutions, which need only the House.", es: "No aprobado por el Senado. Incluye resoluciones de la Cámara, que solo necesitan a la Cámara." },
    when: [...NONE("became_law_date", "vetoed_date", "presented_date", "passed_senate_date"), ["passed_house_date", true]] },
  // Voted down in a chamber and never passed one (e.g. a two-thirds vote that fell short). It went further than
  // committee, so it sits above "reported"; before Dec 17, 2026 these fell through to "Introduced only".
  { key: "failed", en: "Voted down", es: "Rechazado en votación",
    note: { en: "A chamber voted on it and it didn't pass. It hasn't passed either chamber.", es: "Una cámara lo votó y no se aprobó. No lo ha aprobado ninguna cámara." },
    when: NONE("became_law_date", "vetoed_date", "presented_date", "passed_house_date", "passed_senate_date"),
    any: [["failed_house_date", true], ["failed_senate_date", true]] },
  { key: "reported", en: "Reported by committee", es: "Informado por el comité",
    when: [...NONE("became_law_date", "vetoed_date", "presented_date", "passed_house_date", "passed_senate_date", "failed_house_date", "failed_senate_date"), ["reported_date", true]] },
  { key: "introduced", en: "Introduced only", es: "Solo presentado",
    when: NONE("became_law_date", "vetoed_date", "presented_date", "passed_house_date", "passed_senate_date", "failed_house_date", "failed_senate_date", "reported_date") },
];
export const STAGE_KEYS = STAGES.map((s) => s.key);
// "Got at least this far" (the home page's funnel): every stage at or beyond the point, furthest first.
export const REACHED = {
  chamber: ["law", "vetoed", "president", "both", "senate", "house"],
  both: ["law", "vetoed", "president", "both"],
  law: ["law"],
};
// The total across stages, or null unless every one has loaded: a group that failed or is still loading has no
// count, and adding it as 0 printed 2,567 bills for a Congress with 21,054 (#108).
export function stagesTotal(groups, keys) {
  const ok = keys.every((k) => ["done", "more"].includes(groups[k]?.status) && groups[k].count != null);
  return ok ? keys.reduce((n, k) => n + groups[k].count, 0) : null;
}
export const stageByKey = (k) => STAGES.find((s) => s.key === k) ?? null;

// The stage a bill row is in (the first whose tests it meets).
export function billStage(b) {
  const ok = ([c, has]) => Boolean(b?.[c]) === has;
  return STAGES.find((s) => s.when.every(ok) && (!s.any || s.any.some(ok)))?.key ?? "introduced";
}

// Furthest along first; within a stage, most recent action first, then bill number.
export function compareByStage(a, z) {
  return STAGE_KEYS.indexOf(billStage(a)) - STAGE_KEYS.indexOf(billStage(z))
    || String(z.latest_action_date ?? "").localeCompare(String(a.latest_action_date ?? ""))
    || (a.number ?? 0) - (z.number ?? 0);
}

// Apply a stage's tests to a PostgREST query (supabase-js builder).
export function applyStage(q, key) {
  const s = stageByKey(key);
  if (!s) return q;
  for (const [c, has] of s.when) q = has ? q.not(c, "is", null) : q.is(c, null);
  if (s.any) q = q.or(s.any.map(([c, has]) => (has ? `${c}.not.is.null` : `${c}.is.null`)).join(","));
  return q;
}

// Date ranges for "latest action": presets and custom from–to. Returns { from, to } (YYYY-MM-DD or
// null for open ends). `today` is a YYYY-MM-DD string.
export const RANGES = ["7d", "30d", "congress", "custom"];
export function rangeDates(range, { today, from = "", to = "" } = {}) {
  const back = (days) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  };
  const ok = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") ? s : null);
  if (range === "7d") return { from: back(7), to: null };
  if (range === "30d") return { from: back(30), to: null };
  if (range === "custom") return { from: ok(from), to: ok(to) };
  return { from: null, to: null };
}
