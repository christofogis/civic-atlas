// Deterministic checks of an AI summary of a floor statement, run after the AI checker on both
// languages. Any problem found here counts as a failed check (one rewrite, then held). Code, not a
// model, so the same words are caught the same way every time.
//
// THESE LISTS APPLY IDENTICALLY TO EVERY SPEAKER AND EVERY PARTY. A term is here because it
// characterizes people, a measure or its effects; when a speaker uses it, the summary may repeat it
// only inside quotation marks, as the speaker's word. Add terms in pairs where the other side has
// one, and never make a rule that depends on who is speaking.

// Loaded terms (English): allowed only inside quotation marks.
export const LOADED_EN = [
  /\billegal (?:immigrants?|aliens?)\b/i,
  /\baliens?\b/i,
  /\bundocumented\b/i,
  /\bextreme\b/i,
  /\bradical\b/i,
  /\breckless\b/i,
  /\bdangerous\b/i,
  /\bfear-?mongering\b/i,
  /\bclass warfare\b/i,
  /\bsocialist\b/i,
  /\bMAGA\b/,
  /\bwoke\b/i,
  /\bgiveaways?\b/i,
  /\bhandouts?\b/i,
  /\bscams?\b/i,
  /\bshams?\b/i,
  /\b(?:medicare|medicaid|social security)\s+cuts?\b/i,
  /\bcuts?\s+(?:to|in|from|of)\s+(?:medicare|medicaid|social security)\b/i,
  /\btax (?:cuts?|breaks?) for (?:the )?(?:rich|wealthy|wealthiest|billionaires|millionaires)\b/i,
  /\bjob-?killing\b/i,
  /\bcommon[- ]?sense\b/i,
  // Added Nov 30, 2026 after the sample: synonyms for cuts, rating words, words for groups of people,
  // and party names (a summary reports what the speaker said about the bill, not about a party).
  /\b(?:medicare|medicaid|social security)\s+(?:reductions?|slashing)\b/i,
  /\b(?:reductions?|slashing)\s+(?:to|in|from|of)\s+(?:medicare|medicaid|social security)\b/i,
  /\b(?:non|bi)?partisan\b/i,
  /\bcriminals?\b/i,
  /\b(?:republicans?|democrats?|democratic|GOP)\b/i,
];

// The same terms in Spanish. (Word edges are Unicode-aware here: "\b" doesn't see accented letters.)
const es = (body) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, "iu");
export const LOADED_ES = [
  "(?:inmigrantes?|extranjeros?) ilegal(?:es)?",
  "indocumentad[oa]s?",
  "extrem[oa]s?",
  "radical(?:es)?",
  "imprudentes?",
  "peligros[oa]s?",
  "alarmismo",
  "guerra de clases",
  "socialistas?",
  "MAGA",
  "woke",
  "d[aá]divas?",
  "regal[oa]s?",
  "estafas?",
  "farsas?",
  "recortes?\\s+(?:a|en|de|al)\\s+(?:medicare|medicaid|(?:la )?seguridad social)",
  "recortes? de impuestos para (?:los )?(?:ricos|adinerados|millonarios|multimillonarios)",
  "sentido com[uú]n",
  "que (?:destruye|mata) empleos",
  "(?:reducci[oó]n|reducciones) (?:a|de|en) (?:Medicare|Medicaid|la Seguridad Social)",
  "(?:no |bi)?partidist[ao]s?",
  "criminales",
  "republican[oa]s?|dem[oó]cratas?|dem[oó]crata",
].map(es);

// Reporting verbs other than "said" (English and Spanish), refused outside quotation marks.
export const VERBS_EN = /\b(?:urg(?:e|es|ed|ing)|call(?:s|ed|ing)?\s+(?:it|them|him|her|this|that|these|those|the\s+\w+|for\s+(?:colleagues|members|senators|a\s+(?:yes|no)))|claim(?:s|ed|ing)?|argu(?:e|es|ed|ing)|warn(?:s|ed)?|insist(?:s|ed|ing)?|admit(?:s|ted|ting)?\s+that|slam(?:s|med|ming)?|blast(?:s|ed|ing)?|prais(?:e|es|ed|ing)|criticiz(?:e|es|ed|ing)|accus(?:e|es|ed|ing))\b/i;
export const VERBS_ES = es("inst[oó]|insta|instaba|urge|urgi[oó]|pide|pidi[oó]|calific[oó]|llam[oó]|afirm[oó]|sostuvo|argument[oó]|advirti[oó]|insisti[oó]|admiti[oó]|critic[oó]|acus[oó]|elogi[oó]|arremeti[oó]|reclam[oó]");

// The same rules in words, for the writer's instructions (so the writer is told exactly what the
// code will refuse).
export const LOADED_TERMS_TEXT = "illegal immigrant(s), illegal alien(s), alien(s), undocumented, extreme, radical, reckless, dangerous, fear-mongering, class warfare, socialist, MAGA, woke, giveaway, handout, scam, sham, Medicare/Medicaid/Social Security cuts or cuts to Medicare/Medicaid/Social Security, tax cuts (or breaks) for the rich/wealthy/billionaires, job-killing, common-sense/commonsense, Medicare/Medicaid/Social Security reductions, nonpartisan/bipartisan/partisan, criminal(s), the name of any political party";
export const LOADED_TERMS_TEXT_ES = "inmigrante(s) o extranjero(s) ilegal(es), indocumentado(s), extremo, radical, imprudente, peligroso, alarmismo, guerra de clases, socialista, MAGA, woke, dádiva, regalo, estafa, farsa, recortes a Medicare/Medicaid/Seguridad Social, recortes de impuestos para los ricos/millonarios, que destruye empleos, sentido común, reducciones a Medicare/Medicaid/Seguridad Social, (no) partidista/bipartidista, criminales, el nombre de cualquier partido político";
export const VERBS_TEXT = "urge, call (\"called it\"), claim, argue, warn, insist, admit that, slam, blast, praise, criticize, accuse; in Spanish instar, pedir, calificar, llamar, afirmar, sostener, argumentar, advertir, insistir, admitir, criticar, acusar, elogiar, arremeter, reclamar";

// Text with everything inside quotation marks blanked out ("...", “...”, «...»).
export function unquoted(s) {
  return String(s).replace(/"[^"]*"|“[^”]*”|«[^»]*»/g, (m) => " ".repeat(m.length));
}

// Sentences of a summary, without splitting after "Rep.", "Sen.", "H.R.", "U.S." and the like, and
// with a sentence ending inside a closing quotation mark.
const ABBREV = /(?:\b[A-Z]\.|\b(?:Rep|Sen|Del|Res|Con|Mr|Mrs|Ms|Dr|No|St|Jr|Sr|Gen|Sec|Amdt|a\.m|p\.m|etc|vs)\.)$/;
export function summarySentences(s) {
  const out = [];
  for (const piece of String(s).trim().split(/(?<=[.?!]["”»']?)\s+(?=[A-ZÁÉÍÓÚÑ¿¡"“«(])/)) {
    if (out.length && ABBREV.test(out[out.length - 1])) out[out.length - 1] += " " + piece;
    else out.push(piece);
  }
  return out.filter((x) => x.trim());
}
const words = (s) => String(s).split(/\s+/).filter(Boolean).length;
export const MIN_WORDS = 40, MAX_WORDS = 80;

// Problems in one summary, given the reference forms {en, es, surname}. Empty list = passes.
// Remarks about other members or parties are left out of a summary entirely, quoted or not (CLAUDE.md:
// "nothing about other members"). Checked on the whole text, quotations included, because the
// backfill showed paraphrase ("the other party") and quotation ("MAGA, our colleagues who…")
// both carrying such remarks past the loaded-terms rule. Same for every speaker.
export const OTHER_SIDE_EN = /\b(?:(?:the )?other (?:party|side)|across the aisle|my (?:friends|colleagues) on the|members of the other|(?:the|our) (?:majority|minority)(?! of)|republicans?|democrats?|democratic (?:party|leaders?|members?|colleagues)|GOP|MAGA)\b/i;
export const OTHER_SIDE_ES = /(?:^|[^\p{L}])(?:(?:el )?otro (?:partido|lado)|la (?:mayor[ií]a|minor[ií]a)(?! de)|republican[oa]s?|dem[oó]cratas?|MAGA)(?=$|[^\p{L}])/iu;

export function lintSummary({ summary_en, summary_es }, ref) {
  const problems = [];
  const check = (lang, text, first, later, loaded, verbs) => {
    const ss = summarySentences(text);
    if (ss.length < 2 || ss.length > 3) problems.push(`${lang}: ${ss.length} sentences; must be 2 or 3`);
    ss.forEach((s, i) => {
      const start = i === 0 ? first : later;
      if (!s.startsWith(start)) problems.push(`${lang}: sentence ${i + 1} must begin "${start}" — "${s.slice(0, 60)}"`);
    });
    const other = text.match(lang === "en" ? OTHER_SIDE_EN : OTHER_SIDE_ES);
    if (other) problems.push(`${lang}: "${other[0].trim()}" is about other members or a party; leave such remarks out, quoted or not`);
    const bare = unquoted(text);
    const v = bare.match(verbs);
    if (v) problems.push(`${lang}: reporting verb "${v[0].trim()}" outside quotation marks; use only "${lang === "en" ? "said" : "dijo"}"`);
    for (const re of loaded) {
      const m = bare.match(re);
      if (m) problems.push(`${lang}: "${m[0]}" must be in quotation marks as the speaker's word, or left out`);
    }
  };
  check("en", summary_en, `${ref.en} said `, `${ref.surname} also said `, LOADED_EN, VERBS_EN);
  check("es", summary_es, `${ref.es} dijo que `, `${ref.surname} también dijo que `, LOADED_ES, VERBS_ES);
  const n = words(summary_en);
  if (n < MIN_WORDS || n > MAX_WORDS) problems.push(`en: ${n} words; must be ${MIN_WORDS} to ${MAX_WORDS}`);
  return problems;
}
