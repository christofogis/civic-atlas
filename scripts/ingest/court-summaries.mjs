// AI summaries of Supreme Court rulings, written by Claude through Anthropic's Batch API and
// checked before publishing. Two kinds:
//   - the case: what the question was, what the Court decided, its reasoning as stated, and what
//     happens next for the case, from the syllabus (the Reporter of Decisions' summary; for an
//     opinion without one, the per curiam opinion itself). In the Court's voice, never effects on
//     people or policy, no votes, no justices' names (the page lists those from the record).
//   - each opinion (the Court's and every concurrence and dissent): 2 to 4 sentences attributed to
//     its author(s) ("Justice X wrote that…"), from that opinion's own text, the same length range
//     for every opinion, nothing about other justices.
// Same flow as floor-summaries.mjs: each run collects any batch a previous run sent, then sends a
// new one, then waits up to --wait minutes. Every summary is checked by a second request plus the
// code lint (courtLint.mjs); a flagged one is rewritten once with the problems named; flagged twice,
// it is held and never shown. Every case and opinion gets the same instructions; no prompt names a
// party, a president or an ideology.
//
//   node scripts/ingest/court-summaries.mjs                (new and changed cases and opinions)
//   options: --wait 60, --dry-run (count and price; send nothing), --collect-only,
//            --from-file F --print-only (a court-opinions dry run's cases: write, check, rewrite
//            once and print; nothing stored)
import { readFileSync } from "node:fs";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { parseCheck } from "./section-summaries.mjs";
import { notesList } from "./floor-summaries.mjs";
import { courtRoster } from "./courtParse.mjs";
import { opinionRefs, lintOpinionSummary, lintCaseSummary, OP_MIN_WORDS, OP_MAX_WORDS, CASE_MIN_WORDS, CASE_MAX_WORDS } from "./courtLint.mjs";

const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = args.includes("--dry-run");
const COLLECT_ONLY = args.includes("--collect-only");
const FROM_FILE = arg("--from-file");
const PRINT_ONLY = args.includes("--print-only");
const WAIT_MIN = arg("--wait") ? parseInt(arg("--wait"), 10) : 60;
const MODEL = process.env.SUMMARY_MODEL || "claude-haiku-5-5";
const CHECK_MODEL = process.env.CHECK_MODEL || "claude-haiku-5-5";
const JOB = "court-summaries";
export const MAX_CHARS = 450_000;   // longer opinions are linked only (none so far is close)
const MAX_REQUESTS = 20_000;
const API = "https://api.anthropic.com/v1/messages/batches";
const PRICE_IN = Number(process.env.PRICE_IN_PER_MTOK ?? 0.5);
const PRICE_OUT = Number(process.env.PRICE_OUT_PER_MTOK ?? 2.5);
const KEY = process.env.ANTHROPIC_API_KEY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const anthropic = (path, init = {}) => fetch(path.startsWith("http") ? path : `${API}${path}`, {
  ...init,
  headers: { "x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json", ...(init.headers ?? {}) },
});

const NEUTRAL = `Neutrality (the same for every case and every justice):
- Add no background, context, history or outside knowledge: nothing about the people or groups in the case, about the justices, about who appointed them, about earlier or later events, or about reactions to the ruling.
- Never describe or predict effects on people, groups, businesses, governments or policy, and never say how many people a ruling reaches. Never say a ruling or opinion is important, historic, landmark, sweeping, major, controversial, narrow, broad or anything else that rates it.
- Never use ideological or party labels (conservative, liberal, progressive, Republican, Democratic) unless quoting.
- Use the Court's legal terms when they are needed, and explain each one in plain words the first time (for example "remanded (sent back to the lower court)").
- Keep names, numbers, dates, statutes and citations exactly as printed.`;

export const CASE_SYSTEM = `You summarize a United States Supreme Court decision for a nonpartisan public reference website, for readers without legal training. You are given the syllabus prepared by the Court's Reporter of Decisions (or, when there is none, the Court's unsigned per curiam opinion). Readers see your summary labeled as written by AI, next to the official syllabus and a link to the opinion. The page lists separately, from the record, which justices wrote and joined each opinion and the vote, so your summary leaves those out.

Write four parts, in plain language, from the text you are given only:
- "question": 1 or 2 sentences beginning "The question was" — the legal question the Court decided, in plain words.
- "decision": 1 or 2 sentences beginning "The Court" — what the Court held, as the text states it (the "Held:" part of a syllabus).
- "reasoning": 2 to 4 sentences, each beginning "The Court" (for example "The Court wrote that", "The Court said", "The Court concluded that") — the main steps of the Court's reasoning as the text states them, in order. Report them as the Court's; never as facts in your own voice, and never say whether they are right.
- "next": 1 or 2 sentences — what happens to this case now, using the words of the disposition the text states (for example "reversed and remanded", "affirmed", "application for stay granted") and explaining them in plain words: what the Court did to the lower court's judgment or order and, only if the disposition says the case is remanded, that it goes back to the lower court for further proceedings. Say nothing the disposition doesn't state. Nothing about effects beyond the case.
- On an application (for example for a stay), the question is whether to grant the application, and the decision is the Court's ruling on it; keep the text's own qualifiers such as "likely".
- "reasoning" has at most 4 sentences, each beginning "The Court"; choose the main steps rather than listing all of them.
In all: 100 to 200 words (never fewer than 90 or more than 230).

Words a program will refuse: any justice's name; "majority", "dissent", "concurrence", "justices"; a vote count; verbs that characterize or endorse (argued, claimed, contended, insisted, warned, explained, noted, emphasized, acknowledged, recognized, criticized, rejected outright...); rating words (landmark, historic, sweeping, major, significant, important, controversial, unprecedented, strongly, sharply, clearly, correctly, simply, merely) and ideological or party labels, unless inside quotation marks as the text's own words (a legal standard such as "important governmental objective" may be quoted). In "next", nothing about impact, consequences, what could or might or will likely happen beyond the case.

${NEUTRAL}

Spanish: also give each part in neutral Latin American Spanish with the same content and nothing added: "question_es" beginning "La pregunta era", "decision_es" beginning "La Corte", each sentence of "reasoning_es" beginning "La Corte", and "next_es". Keep case names, statutes and quoted words in English inside quotation marks, followed by a Spanish rendering in parentheses when useful.

Reply with JSON only, no other text: {"question_en": "...", "decision_en": "...", "reasoning_en": "...", "next_en": "...", "question_es": "...", "decision_es": "...", "reasoning_es": "...", "next_es": "..."}`;

export const CASE_CHECK_SYSTEM = `You check an AI-written plain-language summary of a United States Supreme Court decision against the text it was written from (the Reporter of Decisions' syllabus, or the Court's per curiam opinion), for a nonpartisan public reference website. The summary has four parts: the question, the decision, the Court's reasoning as stated, and what happens next for the case.

List every problem you find. Look for:
- anything the summary says that the text does not say, or says differently: the question, the holding, a step of reasoning, a name, number, date, statute or citation;
- a holding or disposition stated wrongly or incompletely (for example "affirmed" for "vacated", or leaving out "in part", or the wrong lower court);
- reasoning stated as fact in the summary's own voice instead of as the Court's, or any hint that it is right or wrong;
- added background, context, history, or anything about the parties, the justices, reactions or later events that is not in the text;
- any statement or prediction about effects on people, groups, governments or policy, or about how many people the ruling reaches;
- rating words, ideological or party labels, or verbs that characterize ("argued", "insisted", "explained", ...);
- justices' names, the vote, or mention of a majority, dissent or concurrence;
- a legal term used without a plain explanation the first time;
- the form: "question" not beginning "The question was"; "decision" or any "reasoning" sentence not beginning "The Court"; "next" not stating the disposition.
Then check that the Spanish says the same as the English, with nothing added or missing.

Reply with JSON only, no other text: {"ok": true, "problems": []} or {"ok": false, "problems": ["<the summary's words> — <what the text says or what is wrong>", ...]}`;

export const OP_SYSTEM = `You summarize one opinion in a United States Supreme Court case — the opinion of the Court, a per curiam opinion, a concurrence or a dissent — from that opinion's own text, for a nonpartisan public reference website. Readers see your summary labeled as written by AI, next to summaries of the other opinions in the case written with these same instructions, and a link to the full text. Every opinion, whoever wrote it and whichever side it is on, is summarized the same way and at the same length.

What to write:
- 2 to 4 sentences, 60 to 100 words in all (never fewer than 50 or more than 110), reporting the main points the opinion makes, in the order it makes them: what it concludes and the main reasons it gives.
- Every sentence is attributed to the author(s). The first sentence begins exactly with the English reference form you are given (for example "Justice Lee wrote that" or "Justice Lee wrote for the Court that"); EVERY later sentence begins exactly with the later form you are given (for example "Lee also wrote that") — never "She wrote", "He wrote", "Lee further wrote", "Lee added" or "The opinion". Use the verb "wrote" only; never "argued", "said", "claimed", "insisted", "warned", "explained", "noted", "stressed", "emphasized", "criticized" or any other verb.
- Keep the opinion's own qualifiers and hedges ("often", "likely", "may", "in some cases", "at least") and the conditions it attaches; never state a hedged point as certain or a qualified rule as absolute. When the opinion adopts another opinion's reasons, report its conclusion without naming that opinion.
- Report only what this opinion says. Leave out everything it says about other justices or their opinions (no "the majority", "the dissent", "the concurrence", "colleagues", "Justices", and no justice's name other than the author's), even when the opinion answers them; report instead what this opinion itself concludes and why.
- Use the opinion's own terms. Words of the opinion that characterize something — a label for the ruling, for a party or group, a judgment, a prediction in vivid terms — go in quotation marks. Plain descriptions of the law and facts need no quotation marks.
- Keep names, numbers, dates, statutes and citations exactly as printed.

Words a program will refuse outside quotation marks: any verb other than "wrote" that reports or characterizes (argued, said, claimed, contended, insisted, warned, lamented, explained, noted, observed, emphasized, stressed, acknowledged, admitted, conceded, recognized, criticized, accused, attacked, praised...); rating words (landmark, historic, sweeping, major, significant, important, controversial, unprecedented, dangerous, strongly, sharply, forcefully, scathing, clearly, correctly, rightly, wrongly, simply, merely); ideological or party labels. If the opinion uses one, quote its exact word or describe the point without it. Refused even in quotation marks: "majority", "dissent", "concurrence", "plurality", "colleagues", "Justice(s)" after the opening reference form, and any other justice's name.

${NEUTRAL}

Spanish: give a faithful Spanish version in neutral Latin American Spanish: the same sentences with the same content and nothing added, beginning with the Spanish reference form you are given and EVERY later sentence with the later Spanish form (never "Escribió que" alone or "Añadió"). Words in quotation marks in the English are in quotation marks in the Spanish, and nothing else is.

Before replying, count the English words (60 to 100) and check that every sentence begins with the given forms.

Reply with JSON only, no other text: {"summary_en": "...", "summary_es": "..."}`;

export const OP_CHECK_SYSTEM = `You check an AI-written summary of one opinion in a United States Supreme Court case against the opinion's own text, for a nonpartisan public reference website. The summary should be 2 to 4 sentences, 60 to 100 words (50 to 110 at most), each attributed to the author(s) with "wrote" in the given reference forms, reporting the main points the opinion makes, in its own terms.

List every problem you find. Look for:
- anything the summary says the opinion says that it does not say, or says differently; numbers, names, dates, statutes or citations that differ;
- the opinion's conclusion stated wrongly, or its main point left out;
- a claim stated as fact in the summary's own voice instead of attributed to the author(s); any hint that the opinion is right or wrong;
- any verb other than "wrote"; any description of the author's tone, motive or emotion;
- rating words, ideological or party labels, or the opinion's characterizing words used without quotation marks;
- anything about other justices or their opinions (the majority, the dissent, a concurrence, colleagues, another justice's name);
- added background, context, history, or anything not in the opinion; any statement about effects on people or policy that the opinion does not make, or one the opinion makes that is not attributed to it;
- the form: not 2 to 4 sentences, fewer than 50 or more than 110 words, or a sentence not beginning with the given reference forms.
Then check that the Spanish says the same as the English, with nothing added or missing, using the given Spanish forms.

Reply with JSON only, no other text: {"ok": true, "problems": []} or {"ok": false, "problems": ["<the summary's words> — <what the opinion says or what is wrong>", ...]}`;

const KIND_LABEL = {
  court: "opinion of the Court", per_curiam: "per curiam opinion (unsigned opinion of the Court)", concurrence: "concurring opinion",
  concur_judgment: "opinion concurring in the judgment", concur_part: "opinion concurring in part",
  concur_part_judgment: "opinion concurring in part and concurring in the judgment", concur_dissent_in_part: "opinion concurring in part and dissenting in part",
  dissent: "dissenting opinion", statement: "statement",
};

export function casePrompt(c, sourceText) {
  return [
    `Case: ${c.case_name}, No. ${c.docket}, October Term ${c.term}; decided ${c.decided}`,
    c.proceeding ? `Proceeding: ${c.proceeding}` : null,
    c.disposition ? `Disposition as stated: ${c.disposition}` : null,
    "",
    c.syllabus ? "Syllabus:" : "Per curiam opinion:",
    sourceText,
  ].filter((x) => x != null).join("\n");
}
export function opinionPrompt(c, op, text, roster) {
  const ref = opinionRefs(op, roster);
  return [
    `Case: ${c.case_name}, No. ${c.docket}, October Term ${c.term}; decided ${c.decided}`,
    `This opinion: ${op.heading} (${KIND_LABEL[op.kind] ?? op.kind})`,
    `English reference form: "${ref.en}" (every later sentence begins: "${ref.enLater}")`,
    `Spanish reference form: "${ref.es}" (every later sentence begins: "${ref.esLater}")`,
    "",
    "Opinion text:",
    text,
  ].join("\n");
}

const CASE_FIELDS = ["question_en", "decision_en", "reasoning_en", "next_en", "question_es", "decision_es", "reasoning_es", "next_es"];
const firstJson = (text) => {
  const m = String(text ?? "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
};
export function parseCaseReply(text) {
  const j = firstJson(text);
  if (!j) return null;
  const out = {};
  for (const f of CASE_FIELDS) {
    if (typeof j[f] !== "string" || !j[f].trim()) return null;
    out[f] = j[f].trim();
  }
  const n = CASE_FIELDS.slice(0, 4).map((f) => out[f]).join(" ").split(/\s+/).length;
  if (n < CASE_MIN_WORDS - 30 || n > CASE_MAX_WORDS + 60) return null;
  return out;
}
// A later sentence that opens with a bare pronoun ("She wrote that", "Escribió que") gets the given
// later form instead ("Kagan also wrote that"). Same attribution, same verb; the model kept using
// pronouns despite the instructions. Nothing else in the text is changed.
export function normalizeOpeners(text, later, lang) {
  const re = lang === "en" ? /(^|[.!?]["”]?\s+)(?:She|He|They)(?: also)? wrote that /g : /(^|[.!?]["”]?\s+)(?:Tambi[eé]n )?Escribi(?:ó|eron)(?: también)? que /g;
  return text.replace(re, (m, pre, off) => (off === 0 ? m : `${pre}${later} `));
}
export function parseOpinionReply(text, ref) {
  const j = firstJson(text);
  if (!j || typeof j.summary_en !== "string" || typeof j.summary_es !== "string") return null;
  let en = j.summary_en.trim(), es = j.summary_es.trim();
  if (ref) { en = normalizeOpeners(en, ref.enLater, "en"); es = normalizeOpeners(es, ref.esLater, "es"); }
  const n = en.split(/\s+/).length;
  if (!en || !es || n < OP_MIN_WORDS - 20 || n > OP_MAX_WORDS + 30) return null;
  if (ref && (!en.startsWith(ref.en) || !es.startsWith(ref.es))) return null;
  return { summary_en: en, summary_es: es };
}

const asText = (summary, kind) => (kind === "case" ? CASE_FIELDS.map((f) => `${f}: ${summary[f]}`).join("\n") : `English: ${summary.summary_en}\nSpanish: ${summary.summary_es}`);
const withSummary = (prompt, summary, kind) => `${prompt}\n\nAI summary:\n${asText(summary, kind)}`;
const withProblems = (prompt, problems) => `${prompt}\n\nA reviewer found these problems in an earlier summary. Write a new summary that avoids them:\n${problems.map((p) => `- ${p}`).join("\n")}`;

// The AI checker's verdict combined with the code lint: either failing fails.
export function combined(model, summary, w, roster) {
  const lint = w.kind === "case"
    ? lintCaseSummary(summary, { disposition: w.disposition, roster })
    : lintOpinionSummary(summary, opinionRefs(w.op, roster), roster);
  const problems = [...(model?.problems ?? []), ...lint.map((p) => `[lint] ${p}`)];
  return { ok: !!model?.ok && lint.length === 0, problems, lint };
}

const summaryParams = (system, content) => ({ model: MODEL, max_tokens: 8000, output_config: { effort: "low" }, system, messages: [{ role: "user", content }] });
const checkParams = (system, content) => ({ model: CHECK_MODEL, max_tokens: 8000, system, messages: [{ role: "user", content }] });

// Work items from cases (court-opinions rows with their opinions and texts):
// {kind: "case"|"op", key, case, op?, text, hash, source, prompt, disposition}
export function workItems(cases, roster) {
  const items = [];
  for (const c of cases) {
    const first = c.opinions.find((o) => o.seq === 1);
    const firstText = c.texts.get(1);
    const caseSource = c.syllabus ? { source: "syllabus", text: c.syllabus, hash: c.syllabus_hash } : first && firstText ? { source: "opinion", text: firstText, hash: first.text_hash } : null;
    if (caseSource) items.push({ kind: "case", key: `${c.term}|${c.docket}`, case: c, ...caseSource, disposition: c.disposition, prompt: casePrompt(c, caseSource.text) });
    for (const op of c.opinions) {
      const text = c.texts.get(op.seq);
      if (!text || text.length > MAX_CHARS) continue;
      items.push({ kind: "op", key: `${c.term}|${c.docket}|${op.seq}`, case: c, op, text, hash: op.text_hash, prompt: opinionPrompt(c, op, text, roster) });
    }
  }
  return items;
}
const SYS = { case: [CASE_SYSTEM, CASE_CHECK_SYSTEM], op: [OP_SYSTEM, OP_CHECK_SYSTEM] };
const parseFor = (w, raw, roster) => (w.kind === "case" ? parseCaseReply(raw) : parseOpinionReply(raw, opinionRefs(w.op, roster)));

function estimate(items) {
  const chars = items.reduce((a, w) => a + w.prompt.length + SYS[w.kind][0].length, 0);
  const inTok = Math.round((2 * chars) / 4 * 1.3);
  const outTok = Math.round(items.length * (1200 + 700) * 1.3);
  const cost = (inTok * PRICE_IN + outTok * PRICE_OUT) / 1e6;
  console.log(`estimate for ${items.length} summaries (${items.filter((w) => w.kind === "case").length} cases, ${items.filter((w) => w.kind === "op").length} opinions) with checks and ~30% rewrites: ~${(inTok / 1e6).toFixed(1)}M input, ~${(outTok / 1e6).toFixed(2)}M output tokens; ~$${cost.toFixed(2)} at $${PRICE_IN}/$${PRICE_OUT} per million (batch)`);
  return cost;
}

async function runBatch(requests) {
  const res = await anthropic("", { method: "POST", body: JSON.stringify({ requests }) });
  if (!res.ok) throw new Error(`send batch: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  const batch = await res.json();
  console.log(`sent batch ${batch.id} with ${requests.length} requests`);
  const until = Date.now() + WAIT_MIN * 60_000;
  for (;;) {
    await sleep(30_000);
    const info = await (await anthropic(`/${batch.id}`)).json();
    if (info.processing_status === "ended") {
      const out = await (await anthropic(info.results_url)).text();
      return Object.fromEntries(out.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)).map((r) => [r.custom_id, r]));
    }
    if (Date.now() > until) throw new Error(`batch ${batch.id} not done after ${WAIT_MIN} minutes`);
  }
}
const replyText = (r) => (r?.result?.type === "succeeded" ? (r.result.message.content?.find((c) => c.type === "text")?.text ?? "") : null);

// --from-file --print-only: write, check, rewrite once, check; print. Nothing stored.
async function sample(items, roster) {
  const write = async (list) => {
    const res = await runBatch(list.map((w, i) => ({ custom_id: `s${i}`, params: summaryParams(SYS[w.kind][0], w.rewrite ? withProblems(w.prompt, w.rewrite) : w.prompt) })));
    return list.map((w, i) => ({ ...w, raw: replyText(res[`s${i}`]), summary: parseFor(w, replyText(res[`s${i}`]), roster) }));
  };
  const check = async (list) => {
    const res = await runBatch(list.map((w, i) => ({ custom_id: `c${i}`, params: checkParams(SYS[w.kind][1], withSummary(w.prompt, w.summary, w.kind)) })));
    return list.map((w, i) => ({ ...w, check: combined(parseCheck(replyText(res[`c${i}`])), w.summary, w, roster) }));
  };
  let first = await write(items);
  for (const w of first.filter((x) => !x.summary)) console.log(`unusable reply for ${w.key}: ${JSON.stringify(String(w.raw).slice(0, 600))}`);
  first = await check(first.filter((w) => w.summary));
  const flagged = first.filter((w) => !w.check.ok);
  let second = flagged.length ? await write(flagged.map((w) => ({ ...w, rewrite: w.check.problems, firstProblems: w.check.problems }))) : [];
  second = second.filter((w) => w.summary).length ? await check(second.filter((w) => w.summary)) : [];
  const final = new Map(first.map((w) => [w.key, { ...w, status: w.check.ok ? "passed" : "flagged" }]));
  for (const w of second) final.set(w.key, { ...w, status: w.check.ok ? "passed (rewritten)" : "held" });
  for (const w of items) {
    const f = final.get(w.key);
    console.log(`\n=== ${w.key} ${w.case.case_name} — ${w.kind === "case" ? `case summary from the ${w.source}` : `${w.op.heading}`} — ${f ? f.status : "no usable reply"}`);
    if (!f) continue;
    if (f.firstProblems?.length) console.log(`first draft problems: ${JSON.stringify(f.firstProblems)}`);
    console.log(asText(f.summary, f.kind));
    if (f.check?.problems?.length) console.log(`check: ${JSON.stringify(f.check.problems)}`);
  }
  const passed = [...final.values()].filter((f) => f.status.startsWith("passed")).length;
  console.log(`\n${items.length} summaries; ${passed} passed, ${final.size - passed} not passed, ${items.length - final.size} without a usable reply`);
}

// ---- database mode ------------------------------------------------------------------------

const TABLE = { case: "court_case_summaries", op: "court_opinion_summaries" };
const keyCols = (w) => (w.kind === "case" ? { term: w.case.term, docket: w.case.docket } : { term: w.case.term, docket: w.case.docket, seq: w.op.seq });

async function loadCases(db) {
  const cases = await fetchAll(db, "court_cases", "term,docket,case_name,decided,proceeding,disposition,syllabus,syllabus_hash,per_curiam");
  const ops = await fetchAll(db, "court_opinions", "term,docket,seq,kind,heading,authors,text_hash");
  const byCase = new Map(cases.map((c) => [`${c.term}|${c.docket}`, { ...c, opinions: [], texts: new Map() }]));
  for (const o of ops) byCase.get(`${o.term}|${o.docket}`)?.opinions.push(o);
  return byCase;
}
async function loadTexts(db, c) {
  const { data, error } = await db.from("court_opinion_texts").select("seq,text").eq("term", c.term).eq("docket", c.docket);
  if (error) throw new Error(`read court_opinion_texts: ${error.message}`);
  for (const r of data) c.texts.set(r.seq, r.text);
}

async function collect(db, roster, byCase) {
  const { data: open, error } = await db.from("ai_batches").select("id,model,items").eq("job", JOB).eq("status", "sent");
  if (error) throw new Error(`read ai_batches: ${error.message}`);
  const t = { written: 0, passed: 0, flagged: 0, held: 0, failed: 0, pending: 0 };
  for (const b of open) {
    const info = await (await anthropic(`/${b.id}`)).json();
    if (info.processing_status !== "ended") { t.pending++; console.log(`batch ${b.id}: ${info.processing_status}`); continue; }
    const out = await anthropic(info.results_url);
    if (!out.ok) throw new Error(`batch ${b.id} results: HTTP ${out.status}`);
    for (const line of (await out.text()).split("\n")) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      const item = b.items[r.custom_id];
      if (!item) continue;
      if (r.result?.type !== "succeeded") { t.failed++; continue; }
      const raw = r.result.message.content?.find((c) => c.type === "text")?.text ?? "";
      const c = byCase.get(`${item.term}|${item.docket}`);
      const w = { kind: item.kind, case: c, op: c?.opinions.find((o) => o.seq === item.seq), disposition: c?.disposition };
      const keys = item.kind === "case" ? { term: item.term, docket: item.docket } : { term: item.term, docket: item.docket, seq: item.seq };
      if (item.phase === "c") {
        const model = parseCheck(raw);
        if (!model || !c) { t.failed++; continue; }
        const { ok, problems } = combined(model, item.summary, w, roster);
        const status = ok ? "passed" : (item.attempts ?? 1) >= 2 ? "held" : "flagged";
        let q = db.from(TABLE[item.kind]).update({ status, published: status === "passed", check_notes: problems.length ? problems : null, check_model: b.model });
        for (const [k, v] of Object.entries(keys)) q = q.eq(k, v);
        const { error: e } = await q.eq("attempts", item.attempts ?? 1).eq("source_hash", item.source_hash);
        if (e) throw new Error(`update ${TABLE[item.kind]}: ${e.message}`);
        t[status]++;
      } else {
        if (!c || (item.kind === "op" && !w.op)) { t.failed++; continue; }
        const parsed = parseFor(w, raw, roster);
        if (!parsed) { t.failed++; console.log(`${r.custom_id}: reply not in the expected form`); continue; }
        await upsertBatches(db, TABLE[item.kind], [{ ...keys, ...(item.kind === "case" ? { source: item.source } : {}), source_hash: item.source_hash, ...parsed,
          model: b.model, batch_id: b.id, status: "unchecked", published: false, attempts: item.attempts ?? 1, check_notes: item.problems ?? null, check_model: null }],
        Object.keys(keys).join(","));
        t.written++;
      }
    }
    await db.from("ai_batches").update({ status: "collected", collected_at: new Date().toISOString(), counts: t }).eq("id", b.id);
  }
  return t;
}

async function send(db, roster, byCase, { newSummaries }) {
  const stored = new Map();
  for (const kind of ["case", "op"]) {
    const cols = kind === "case" ? "term,docket,source,source_hash,status,attempts,check_notes,batch_id," + CASE_FIELDS.join(",") : "term,docket,seq,source_hash,status,attempts,check_notes,batch_id,summary_en,summary_es";
    for (const r of await fetchAll(db, TABLE[kind], cols)) stored.set(kind === "case" ? `${r.term}|${r.docket}` : `${r.term}|${r.docket}|${r.seq}`, r);
  }
  const inFlight = new Set();
  const { data: open } = await db.from("ai_batches").select("items").eq("job", JOB).eq("status", "sent");
  for (const b of open ?? []) for (const it of Object.values(b.items)) inFlight.add(it.key);
  // Only cases with something to do get their texts read.
  const need = [];
  for (const c of byCase.values()) {
    const keys = [`${c.term}|${c.docket}`, ...c.opinions.map((o) => `${c.term}|${c.docket}|${o.seq}`)];
    const hashes = new Map([[keys[0], c.syllabus_hash], ...c.opinions.map((o) => [`${c.term}|${c.docket}|${o.seq}`, o.text_hash])]);
    if (keys.some((k) => !inFlight.has(k) && (!stored.get(k) || stored.get(k).status === "unchecked" || stored.get(k).status === "flagged" || (hashes.get(k) && stored.get(k).source_hash !== hashes.get(k))))) need.push(c);
  }
  for (const c of need) await loadTexts(db, c);
  const items = workItems(need, roster);
  const requests = [], batchItems = {};
  const add = (phase, w, params, extra = {}) => {
    const id = `${phase}${requests.length}`;
    batchItems[id] = { phase, kind: w.kind, key: w.key, term: w.case.term, docket: w.case.docket, seq: w.op?.seq ?? null, source: w.source ?? null, source_hash: w.hash, ...extra };
    requests.push({ custom_id: id, params });
  };
  const toWrite = [];
  for (const w of items) {
    if (inFlight.has(w.key) || requests.length >= MAX_REQUESTS) continue;
    const row = stored.get(w.key);
    if (!row || row.source_hash !== w.hash) { if (newSummaries) { toWrite.push(w); add("s", w, summaryParams(SYS[w.kind][0], w.prompt), { attempts: 1 }); } continue; }
    if (row.status === "unchecked") {
      const summary = w.kind === "case" ? Object.fromEntries(CASE_FIELDS.map((f) => [f, row[f]])) : { summary_en: row.summary_en, summary_es: row.summary_es };
      add("c", w, checkParams(SYS[w.kind][1], withSummary(w.prompt, summary, w.kind)), { attempts: row.attempts, summary });
    } else if (row.status === "flagged") {
      const problems = notesList(row.check_notes);
      add("r", w, summaryParams(SYS[w.kind][0], withProblems(w.prompt, problems)), { attempts: (row.attempts ?? 1) + 1, problems });
    }
  }
  console.log(`${byCase.size} cases; ${requests.length} requests`);
  if (DRY) { estimate(toWrite); return { sent: 0 }; }
  if (!requests.length) return { sent: 0 };
  const res = await anthropic("", { method: "POST", body: JSON.stringify({ requests }) });
  if (!res.ok) throw new Error(`send batch: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  const batch = await res.json();
  const { error } = await db.from("ai_batches").insert({ id: batch.id, job: JOB, model: MODEL, items: batchItems });
  if (error) throw new Error(`record batch ${batch.id}: ${error.message}`);
  console.log(`sent batch ${batch.id} with ${requests.length} requests`);
  return { sent: requests.length };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const roster = courtRoster(JSON.parse(readFileSync("public/data/justices.json", "utf8")));
  if (FROM_FILE) {
    // A court-opinions dry run's output (--out): [{kase, opinions, texts}]
    const rows = JSON.parse(readFileSync(FROM_FILE, "utf8"));
    const cases = rows.map((r) => ({ ...r.kase, opinions: r.opinions, texts: new Map((r.texts ?? []).map((x) => [x.seq, x.text])) }));
    const items = workItems(cases, roster);
    estimate(items);
    if (PRINT_ONLY) {
      if (!KEY) throw new Error("ANTHROPIC_API_KEY must be set to sample summaries");
      await sample(items, roster);
    }
  } else {
    if (!KEY && !DRY) throw new Error("ANTHROPIC_API_KEY must be set");
    const db = getClient({ readOnly: DRY });
    const work = async () => {
      const byCase = await loadCases(db);
      const until = Date.now() + WAIT_MIN * 60_000;
      const total = { written: 0, passed: 0, flagged: 0, held: 0, failed: 0 };
      let first = true;
      for (;;) {
        const c = DRY ? { pending: 0 } : await collect(db, roster, byCase);
        for (const k of Object.keys(total)) total[k] += c[k] ?? 0;
        const s = COLLECT_ONLY || c.pending ? { sent: 0 } : await send(db, roster, byCase, { newSummaries: first });
        if (!COLLECT_ONLY && !c.pending) first = false;
        if (DRY || (!s.sent && !c.pending)) break;
        if (Date.now() > until) { console.log("wait over; a later run collects what is pending"); break; }
        await sleep(60_000);
      }
      console.log("done", total);
      return { rows_inserted: total.written, rows_updated: total.passed + total.flagged + total.held };
    };
    if (DRY) await work();
    else await withRun(db, JOB, work);
  }
}
