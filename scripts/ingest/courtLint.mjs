// Deterministic checks of the AI summaries of Supreme Court rulings, run after the AI checker on
// both languages. Any problem found here counts as a failed check (one rewrite, then held). Code,
// not a model, so the same words are caught the same way every time.
//
// THESE LISTS APPLY IDENTICALLY TO EVERY JUSTICE, EVERY OPINION AND EVERY SIDE OF A CASE. A term is
// here because it rates a ruling, a justice or an effect; when an opinion uses it, an opinion
// summary may repeat it only inside quotation marks, as the justice's word. The case summary (in
// the Court's voice, from the syllabus) may not use these terms at all.
import { unquoted, summarySentences as floorSentences } from "./floorLint.mjs";

export { unquoted };
// Sentences, not cutting after case-name and citation abbreviations ("Geduldig v. Aiello", "U. S.",
// "No. 22–451", "Inc.", "et al.").
const CASE_ABBR = /(?:\bv|\bvs|\bInc|\bCo|\bCorp|\bLtd|\bal|\bNo|\bNos|\bU\. S|\bSt|\bDept|\bAssn|\bDist|\bCir|\bJ|\bJJ)\.$/;
export function summarySentences(text) {
  const out = [];
  for (const s of floorSentences(text)) {
    if (out.length && CASE_ABBR.test(out[out.length - 1])) out[out.length - 1] += " " + s;
    else out.push(s);
  }
  return out;
}

const es = (body) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, "iu");

// Words that rate a ruling, a justice or an effect; ideological and party labels.
export const LOADED_EN = [
  /\blandmark\b/i, /\bhistoric\b/i, /\bsweeping\b/i, /\bblockbuster\b/i, /\bmajor(?! questions?)\b/i, /\bsignificant(?:ly)?\b/i,
  /\bimportant\b/i, /\bcontroversial\b/i, /\bsharp(?:ly)?\b/i, /\bstrong(?:ly)?\b/i, /\bforceful(?:ly)?\b/i, /\bscathing\b/i,
  /\bblistering\b/i, /\bfiery\b/i, /\bstunning\b/i, /\bdramatic(?:ally)?\b/i, /\bradical\b/i, /\bextreme\b/i,
  /\bactivis[mt]\b/i, /\bconservatives?\b/i, /\bliberals?\b/i, /\bprogressives?\b/i, /\b(?:non|bi)?partisan\b/i,
  /\bideolog(?:y|ical|ically)\b/i, /\b(?:republicans?|democrats?|democratic party|GOP)\b/i, /\bunprecedented\b/i,
  /\bdangerous\b/i, /\bvictor(?:y|ies)\b/i, /\bsetbacks?\b/i, /\bblows?\b/i, 
  /\bgutt(?:ed|ing|s)\b/i, /\bcontroversy\b/i, /\bnotabl[ey]\b/i, /\bclearly\b/i,
  /\bcorrect(?:ly)?\b/i, /\brightly\b/i, /\bwrong(?:ly)?\b/i, /\bmerely\b/i, /\bsimply\b/i,
];
export const LOADED_ES = [
  "trascendental(?:es)?", "emblem[aá]tic[oa]s?", "importantes?", "significativ[oa]s?", "polémic[oa]s?",
  "contundentes?", "tajante(?:s|mente)?", "radical(?:es)?", "extrem[oa]s?",
  "activistas?", "activismo", "conservador(?:a|es|as)?", "liberal(?:es)?", "progresistas?", "(?:bi|no )?partidist[ao]s?",
  "ideol[oó]gic[oa]s?", "republican[oa]s?", "dem[oó]cratas?", "sin precedentes", "peligros[oa]s?", "victorias?",
  "derrotas?", "reveses?", "claramente", "correctamente", "acertadamente",
  "err[oó]neamente", "se equivoc[aó]", "simplemente", "meramente",
].map(es);

// Verbs that characterize how something was said (or endorse it), refused outside quotation marks.
export const VERBS_EN = /\b(?:argu(?:e|es|ed|ing)|claim(?:ed|ing)|claims that|contend(?:s|ed|ing)?|insist(?:s|ed|ing)?|warn(?:s|ed|ing)?|lament(?:s|ed|ing)?|accus(?:e|es|ed|ing)|criticiz(?:e|es|ed|ing)|blast(?:s|ed|ing)?|slam(?:s|med|ming)?|chid(?:e|es|ed|ing)|scold(?:s|ed|ing)?|derid(?:e|es|ed|ing)|mock(?:s|ed|ing)?|decr(?:y|ies|ied|ying)|castigat(?:e|es|ed|ing)|excoriat(?:e|es|ed|ing)|conced(?:e|es|ed|ing)|admit(?:s|ted|ting)? that|acknowledg(?:e|es|ed|ing)|not(?:e|es|ed|ing) that|observ(?:e|es|ed|ing)|explain(?:s|ed|ing)?|emphasiz(?:e|es|ed|ing)|stress(?:es|ed|ing)?|point(?:s|ed)? out|made clear|recogniz(?:e|es|ed|ing)|attack(?:ed|ing)|praise(?:s|d)?|prais(?:ing))\b/i;
export const VERBS_ES = es("argumentó|argumenta que|sostuvo|sostiene que|afirmó|insistió|advirtió|lamentó|acusó|criticó|arremetió|reprochó|se burló|condenó|admitió que|reconoció|explicó|subrayó|destacó|enfatizó|señaló|observó|atacó|elogió|dejó claro");

// Other justices' opinions and the justices as a group: an opinion summary reports only what its
// own author(s) wrote, so these are refused quoted or not (the Court, as an institution, may be
// named). Justices' names are checked separately (any justice not an author of the opinion).
export const OTHERS_EN = /\b(?:[Mm]ajority|[Dd]issents?|[Dd]issenters?|[Dd]issenting (?:opinion|[Jj]ustices?)|[Cc]oncurrences?|[Cc]oncurring (?:opinion|[Jj]ustices?)|[Pp]lurality|[Cc]olleagues?|[Mm]y (?:friends|colleagues)|[Jj]ustices|Justice [A-Z])/;
export const OTHERS_ES = es("mayor[ií]a|disidencias?|disidentes?|votos? (?:particular(?:es)?|disidentes?|concurrentes?)|opini[oó]n(?:es)? (?:disidentes?|concurrentes?)|colegas|magistrad[oa]s|pluralidad");

// Effects on people or policy and predictions, refused in the case summary's "what happens next".
export const EFFECTS_EN = /\b(?:impact(?:s|ed)?|affect(?:s|ed|ing)? (?:millions|thousands|many|people|Americans|families|workers|voters|businesses)|consequences?|millions of|could|might|likely|ramifications?|implications?)\b/i;
export const EFFECTS_ES = es("impacto|repercusi[oó]n(?:es)?|consecuencias?|millones de|podr[ií]an?|probablemente|implicaciones");

const words = (s) => String(s).split(/\s+/).filter(Boolean).length;
export const OP_MIN_WORDS = 50, OP_MAX_WORDS = 110;
export const CASE_MIN_WORDS = 90, CASE_MAX_WORDS = 230;

// How an opinion summary names its author(s).
//   roster: [{key, name, title, es_noun}] ; op: {kind, authors}
export function opinionRefs(op, roster) {
  const byKey = new Map(roster.map((j) => [j.key, j]));
  const surname = (k) => (byKey.get(k)?.name ?? k).replace(/,?\s+Jr\.?$/, "").trim().split(/\s+/).pop();
  if (op.kind === "per_curiam" || !op.authors.length) {
    return { en: "The Court wrote in an unsigned opinion that", enLater: "The Court also wrote that", es: "La Corte escribió en una opinión sin firma que", esLater: "La Corte también escribió que", authors: [] };
  }
  const forCourt = op.kind === "court" ? " for the Court" : "";
  const forCourtEs = op.kind === "court" ? " en nombre de la Corte" : "";
  if (op.authors.length === 1) {
    const j = byKey.get(op.authors[0]) ?? { title: "associate" };
    const s = surname(op.authors[0]);
    const en = j.title === "chief" ? `Chief Justice ${s}` : `Justice ${s}`;
    const es = j.title === "chief" ? `El presidente de la Corte, ${s},` : `${cap(j.es_noun ?? "el magistrado")} ${s}`;
    return { en: `${en} wrote${forCourt} that`, enLater: `${s} also wrote that`, es: `${es} escribió${forCourtEs} que`, esLater: `${s} también escribió que`, authors: op.authors };
  }
  const names = op.authors.map(surname);
  const list = (arr, and) => (arr.length === 2 ? `${arr[0]} ${and} ${arr[1]}` : `${arr.slice(0, -1).join(", ")} ${and} ${arr[arr.length - 1]}`);
  const allFemale = op.authors.every((k) => /^la /.test(byKey.get(k)?.es_noun ?? ""));
  return {
    en: `Justices ${list(names, "and")} wrote${forCourt} that`, enLater: "They also wrote that",
    es: `${allFemale ? "Las magistradas" : "Los magistrados"} ${list(names, "y")} escribieron${forCourtEs} que`, esLater: "También escribieron que",
    authors: op.authors,
  };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Surnames of justices other than the authors, as they'd appear in text.
function otherNames(roster, authors) {
  return roster.filter((j) => !authors.includes(j.key)).map((j) => j.name.replace(/,?\s+Jr\.?$/, "").trim().split(/\s+/).pop());
}

// Problems in an opinion summary {summary_en, summary_es}. Empty list = passes.
export function lintOpinionSummary(s, ref, roster) {
  const problems = [];
  const check = (lang, text, first, later, loaded, verbs, others) => {
    const ss = summarySentences(text);
    if (ss.length < 2 || ss.length > 4) problems.push(`${lang}: ${ss.length} sentences; must be 2 to 4`);
    ss.forEach((x, i) => {
      const start = i === 0 ? first : later;
      if (!x.startsWith(start)) problems.push(`${lang}: sentence ${i + 1} must begin "${start}" — "${x.slice(0, 70)}"`);
    });
    // The reference form itself ("Justice Barrett wrote that") is not a reference to others.
    const body = ss.map((x, i) => (x.startsWith(i === 0 ? first : later) ? x.slice((i === 0 ? first : later).length) : x)).join(" ");
    const o = body.match(others);
    if (o) problems.push(`${lang}: "${o[0].trim()}" refers to other justices or their opinions; leave it out, quoted or not`);
    for (const n of otherNames(roster, ref.authors)) {
      if (new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, "u").test(text)) problems.push(`${lang}: names another justice (${n}); leave it out`);
    }
    const bare = unquoted(text);
    const v = bare.match(verbs);
    if (v) problems.push(`${lang}: verb "${v[0].trim()}" outside quotation marks; use only "${lang === "en" ? "wrote" : "escribió"}"`);
    for (const re of loaded) {
      const m = bare.match(re);
      if (m) problems.push(`${lang}: "${m[0]}" must be in quotation marks as the opinion's word, or left out`);
    }
  };
  check("en", s.summary_en, ref.en, ref.enLater, LOADED_EN, VERBS_EN, OTHERS_EN);
  check("es", s.summary_es, ref.es, ref.esLater, LOADED_ES, VERBS_ES, OTHERS_ES);
  const n = words(s.summary_en);
  if (n < OP_MIN_WORDS || n > OP_MAX_WORDS) problems.push(`en: ${n} words; must be ${OP_MIN_WORDS} to ${OP_MAX_WORDS}`);
  return problems;
}

// Disposition words a "what happens next" part must carry, from the syllabus's own disposition.
const DISPO = [
  [/affirm/i, /affirm/i, /confirm|ratific/i], [/revers/i, /revers/i, /revoc/i], [/vacat/i, /vacat/i, /anul|dej[oó] sin efecto|invalid|vac[oó]/i],
  [/remand/i, /remand|sent .* back|returns? .* to/i, /devol|reenvi|regres/i], [/dismiss/i, /dismiss/i, /desestim|archiv|rechaz/i],
  [/grant/i, /grant/i, /conced|otorg|aprob/i], [/den(?:y|ied)/i, /den(?:y|ied)|turned down|rejected/i, /neg|deneg|rechaz/i],
];

// Problems in a case summary {question_en, decision_en, reasoning_en, next_en, *_es}.
export function lintCaseSummary(s, { disposition, roster }) {
  const problems = [];
  const names = roster.map((j) => j.name.replace(/,?\s+Jr\.?$/, "").trim().split(/\s+/).pop());
  for (const lang of ["en", "es"]) {
    const parts = ["question", "decision", "reasoning", "next"].map((p) => [p, String(s[`${p}_${lang}`] ?? "")]);
    const all = parts.map(([, t]) => t).join(" ");
    const bare = unquoted(all);
    const loaded = lang === "en" ? LOADED_EN : LOADED_ES;
    for (const re of loaded) { const m = bare.match(re); if (m) problems.push(`${lang}: "${m[0]}" rates the ruling or uses a label; leave it out`); }
    const v = bare.match(lang === "en" ? VERBS_EN : VERBS_ES);
    if (v) problems.push(`${lang}: verb "${v[0].trim()}"; report what the Court held and wrote without characterizing it`);
    const o = all.match(lang === "en" ? OTHERS_EN : OTHERS_ES);
    if (o) problems.push(`${lang}: "${o[0].trim()}" — the case summary reports the Court's decision only, not the votes or other opinions`);
    for (const n of names) if (new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, "u").test(all)) problems.push(`${lang}: names a justice (${n}); the page lists who wrote and joined`);
    if (/\b\d\s*[–-]\s*\d\b/.test(all)) problems.push(`${lang}: gives a vote count; the page shows it from the record`);
    const e = unquoted(parts[3][1]).match(lang === "en" ? EFFECTS_EN : EFFECTS_ES);
    if (e) problems.push(`${lang}: "${e[0]}" describes effects or predicts; describe only what the Court decided and what happens to the case`);
    for (const [p, t] of parts) {
      const ss = summarySentences(t);
      const [min, max] = p === "reasoning" ? [2, 4] : [1, 2];
      if (ss.length < min || ss.length > max) problems.push(`${lang}: ${p} has ${ss.length} sentences; must be ${min} to ${max}`);
    }
    const qStart = lang === "en" ? "The question was" : "La pregunta era";
    if (!parts[0][1].startsWith(qStart)) problems.push(`${lang}: question must begin "${qStart}"`);
    const court = lang === "en" ? "The Court" : "La Corte";
    for (const x of summarySentences(parts[2][1])) if (!x.startsWith(court)) problems.push(`${lang}: each reasoning sentence must begin "${court}" — "${x.slice(0, 60)}"`);
    if (!parts[1][1].startsWith(court)) problems.push(`${lang}: decision must begin "${court}"`);
    if (disposition) {
      for (const [has, en, esRe] of DISPO) {
        if (has.test(disposition) && !(lang === "en" ? en : esRe).test(parts[3][1])) problems.push(`${lang}: what happens next must state the disposition ("${disposition}")`);
      }
    }
  }
  const n = words(["question", "decision", "reasoning", "next"].map((p) => s[`${p}_en`]).join(" "));
  if (n < CASE_MIN_WORDS || n > CASE_MAX_WORDS) problems.push(`en: ${n} words in all; must be ${CASE_MIN_WORDS} to ${CASE_MAX_WORDS}`);
  return problems;
}
