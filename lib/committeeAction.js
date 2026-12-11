// What one committee did with one bill, in plain words, from the activity names GovInfo Bill Status
// records for that committee (bill_committees.activities, e.g. "Referred To", "Markup By",
// "Reported By", "Discharged From"). One fixed priority, the same for every committee, chamber and
// sponsor: the furthest step the committee itself took. The clerk's wording stays on the page next
// to it. Activities of a subcommittee are on the subcommittee's own row, not counted here.
// Methods: /methods#committee-action.

const has = (acts, re) => acts.some((a) => re.test(a));

// en/es: on a committee's page. short_en/short_es: next to the committee's name on a bill page.
export const COMMITTEE_ACTIONS = {
  reported: { en: "Reported by this committee", es: "Informado por este comité",
    short_en: "reported it", short_es: "lo informó" },
  discharged: { en: "Taken from this committee without its report (discharged)", es: "Sacado de este comité sin su informe",
    short_en: "taken from the committee without its report (discharged)", short_es: "sacado del comité sin su informe" },
  considered: { en: "Hearing or markup held; not reported", es: "Hubo audiencia o sesión de enmiendas; no se informó",
    short_en: "hearing or markup held; not reported", short_es: "hubo audiencia o sesión de enmiendas; no se informó" },
  letters: { en: "Letters exchanged with another committee; not reported", es: "Se intercambiaron cartas con otro comité; no se informó",
    short_en: "letters exchanged with another committee; not reported", short_es: "se intercambiaron cartas con otro comité; no se informó" },
  referred: { en: "Sent here; no further action by this committee in the record", es: "Remitido aquí; el registro no muestra otra acción de este comité",
    short_en: "no action after referral in the record", short_es: "el registro no muestra acción después de la remisión" },
};

// Returns a key of COMMITTEE_ACTIONS, or null when the record has nothing readable (only "Unknown",
// or no activities), so the page shows the clerk's wording alone rather than a guess.
export function committeeAction(activities) {
  const acts = (activities ?? []).map((a) => String(a).trim()).filter(Boolean);
  if (has(acts, /^reported\b/i)) return "reported"; // "Reported By", "Reported Original Measure"
  if (has(acts, /^discharged\b/i)) return "discharged";
  if (has(acts, /^(markup|hearings)\b/i)) return "considered";
  if (has(acts, /exchange of letters/i)) return "letters";
  if (has(acts, /referred\b/i)) return "referred"; // "Referred To", "Re-Referred to"
  return null;
}

export const committeeActionText = (activities, lang = "en", { short = false } = {}) => {
  const k = committeeAction(activities);
  return k ? COMMITTEE_ACTIONS[k][`${short ? "short_" : ""}${lang === "es" ? "es" : "en"}`] : null;
};

// For a list of a committee's bills: how many of them it reported. Denominator is every bill listed.
export function reportedCount(rows) {
  return rows.reduce((n, r) => n + (committeeAction(r.activities) === "reported" ? 1 : 0), 0);
}
