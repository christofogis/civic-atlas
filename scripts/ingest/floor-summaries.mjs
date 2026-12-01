// Short AI summaries of the floor statements in floor_statements (2 or 3 attributed sentences, in
// English and Spanish), written by Claude through Anthropic's Batch API and checked before
// publishing. Same flow as bill-summaries.mjs: each run collects any batch a previous run sent,
// then sends a new one, then waits up to --wait minutes. Every summary is checked against the
// statement by a second request; a flagged one is rewritten once with the problems named; flagged
// twice, it is held and never shown (the page then shows the full statement only).
//
// Every statement gets the same instructions; the prompt carries no party, and both sides of a
// debate are summarized the same way.
//
//   node scripts/ingest/floor-summaries.mjs                 (new and changed statements)
//   options: --wait 60, --dry-run (print one request and a cost estimate), --redo, --collect-only,
//            --from-file F (statements from a floor-debates dry run instead of the database),
//            --print-only (with --from-file: send, wait, and print the summaries and checks; write nothing)
import { readFileSync } from "node:fs";
import { getClient, fetchAll, upsertBatches, withRun } from "./lib.mjs";
import { parseCheck } from "./section-summaries.mjs";
import { textHash } from "./floor-debates.mjs";
import { lintSummary, LOADED_TERMS_TEXT, LOADED_TERMS_TEXT_ES, VERBS_TEXT } from "./floorLint.mjs";

const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = args.includes("--dry-run");
const COLLECT_ONLY = args.includes("--collect-only");
const REDO = args.includes("--redo");
const FROM_FILE = arg("--from-file");
const PRINT_ONLY = args.includes("--print-only");
const WAIT_MIN = arg("--wait") ? parseInt(arg("--wait"), 10) : 60;

const MODEL = process.env.SUMMARY_MODEL || "claude-haiku-5-5";
const CHECK_MODEL = process.env.CHECK_MODEL || "claude-haiku-5-5";
const JOB = "floor-summaries";
export const MAX_CHARS = 80_000;    // longer statements are shown in full only, without a summary
const MAX_REQUESTS = 20_000;
const API = "https://api.anthropic.com/v1/messages/batches";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PRICE_IN = Number(process.env.PRICE_IN_PER_MTOK ?? 0.5);
const PRICE_OUT = Number(process.env.PRICE_OUT_PER_MTOK ?? 2.5);
const KEY = process.env.ANTHROPIC_API_KEY;
const anthropic = (path, init = {}) => fetch(path.startsWith("http") ? path : `${API}${path}`, {
  ...init,
  headers: { "x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json", ...(init.headers ?? {}) },
});

export const SYSTEM = `You summarize one member of Congress's statement on the House or Senate floor about a measure, from the Congressional Record, for a nonpartisan public reference website. Readers see your summary next to the full statement, labeled as written by AI. The same instructions are used for every member of every party, and a summary of another member's statement in the same debate sits next to yours, so it must read the same way.

What to write:
- 2 or 3 sentences, 45 to 75 words in all (never fewer than 40 or more than 80), reporting the main points the speaker made about the measure, in the order the speaker made them.
- Every sentence is attributed to the speaker. The first sentence begins with the English reference form you are given followed by "said" (for example "Rep. Lee said"). Each later sentence begins with the surname followed by "also said" (for example "Lee also said"). Use the verb "said" only; never "claimed", "argued", "admitted", "insisted", "warned", "noted", "touted" or any other verb.
- Report only what the speaker said about this measure: what the speaker said it does or would do, whom the speaker said it would affect, and the reasons the speaker gave for supporting or opposing it. If the speaker said how they would vote or asked others to vote a certain way, you may include it, with "said" ("Rep. Lee said members should vote no"). Leave out anything the speaker said about other bills, other topics or their own other work: never mention another bill or law (including one the speaker wrote or reintroduced) unless the speaker said this measure contains, changes or replaces it.
- Use the speaker's own terms. Words of the speaker's that characterize something go in quotation marks: a label for the measure, for people or groups (for example a term for immigrants, workers or the other party), a judgment, or a prediction in vivid terms. Plain descriptions (amounts, programs, agencies, what a provision does) need no quotation marks.
- Keep numbers, amounts, dates and names exactly as the speaker stated them. Do not round, total, convert or correct them.

Words a program will refuse outside quotation marks (the same list for every speaker):
- Reporting verbs other than "said", anywhere in the summary, even inside a clause after "said": ${VERBS_TEXT}. Write "Lee also said members should vote no", never "Lee also said he urges a no vote" or "Lee urged". Also avoid "cited", "noted" and "called for".
- Terms that characterize people, a measure or its effects: ${LOADED_TERMS_TEXT}. In Spanish: ${LOADED_TERMS_TEXT_ES}. If the speaker used one, either quote the speaker's exact word in quotation marks or describe the point without it.

Neutrality:
- Every claim is the speaker's. Never state a claim as fact in your own voice, and never say or suggest whether a claim is true, false, disputed or misleading.
- Never describe the speaker's motive, tone, intent, emotion or strategy (no "in an effort to", "attacked", "passionately", "slammed", "defended").
- Add no background, context, facts or outside knowledge, and no words of your own that judge or rate (such as significant, extreme, controversial, harmful, important, bipartisan, partisan), unless quoted from the speaker.
- Leave out remarks aimed at other members, parties, officials or administrations as persons; thanks and tributes; and procedure (yielding time, requests for consent, time remaining).
- If the speaker placed other material in the Record (a letter, table or estimate), mention it only as the speaker described it.

Spanish:
- Give a faithful Spanish version in neutral Latin American Spanish: the same sentences with the same content and nothing added, beginning with the Spanish reference form you are given followed by "dijo que", and each later sentence with the surname followed by "también dijo que".
- Keep official names of laws, programs and acts in English as printed. Put the Spanish translation of quoted words in quotation marks too.

Reply with JSON only, no other text: {"summary_en": "...", "summary_es": "..."}`;

export const CHECK_SYSTEM = `You check an AI-written summary of a member of Congress's floor statement against the statement itself, from the Congressional Record, for a nonpartisan public reference website. The summary should be 2 or 3 sentences, 45 to 75 words (40 to 80 at most), each attributed to the speaker with "said" or "also said", reporting the main points the speaker made about the measure in the speaker's own terms.

List every problem you find. Look for:
- anything the summary says the speaker said that the statement does not say, or says differently; numbers, amounts, dates or names that differ from the statement;
- a claim stated as fact in the summary's own voice instead of attributed to the speaker;
- any statement or hint about whether a claim is true, false, disputed or misleading;
- any description of the speaker's motive, tone, intent, emotion or strategy, or any verb other than "said" ("claimed", "argued", "warned", "noted", ...);
- words that judge or rate (such as significant, extreme, controversial, harmful, important, bipartisan, partisan) that are not in quotation marks as the speaker's words; a characterizing label of the speaker's (for the measure, or for people or groups) used without quotation marks;
- added background, context or facts that are not in the statement;
- leaving out the speaker's main point about the measure, or making the speaker's position on the measure seem different from what the statement says;
- remarks aimed at other members, parties, officials or administrations as persons, thanks, or procedure included in the summary;
- anything the speaker said about other bills, other topics or their own other work, rather than about this measure; in particular, any other bill or law named in the summary that the speaker did not say this measure contains, changes or replaces (for example, another bill the speaker introduced);
- the form: not 2 or 3 sentences, fewer than 40 or more than 80 words, or a sentence that does not begin with the given reference form + "said" (first sentence) or the surname + "also said" (later sentences).

Then check that the Spanish says the same as the English, with nothing added or missing, using the Spanish reference form + "dijo que" and the surname + "también dijo que".

Reply with JSON only, no other text: {"ok": true, "problems": []} or {"ok": false, "problems": ["<the summary's words> — <what the statement says or what is wrong>", ...]}`;

const billLabel = { hr: "H.R.", s: "S.", hjres: "H.J.Res.", sjres: "S.J.Res.", hconres: "H.Con.Res.", sconres: "S.Con.Res." };
const ordinal = (n) => `${n}${["th", "st", "nd", "rd"][(n % 100 >= 11 && n % 100 <= 13) ? 0 : (n % 10 < 4 ? n % 10 : 0)]}`;
const longDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });
const TERRITORY = new Set(["DC", "GU", "VI", "AS", "MP"]);

// How the summary names the speaker: by chamber and seat, and in Spanish by the honorific the
// Record prints ("Mr." / "Ms." / "Mrs."), so no party or other trait enters the prompt.
export function referenceForms(st) {
  const surname = st.last_name || String(st.printed_name).replace(/^(?:Mr|Ms|Mrs|Miss)\.\s+/, "").replace(/\s+of\s+.*$/, "");
  const female = /^(Ms|Mrs|Miss)\./.test(st.printed_name);
  let en, es;
  if (st.chamber === "senate") { en = `Sen. ${surname}`; es = `${female ? "La senadora" : "El senador"} ${surname}`; }
  else if (st.state === "PR") { en = `Resident Commissioner ${surname}`; es = `${female ? "La comisionada residente" : "El comisionado residente"} ${surname}`; }
  else if (TERRITORY.has(st.state)) { en = `Del. ${surname}`; es = `${female ? "La delegada" : "El delegado"} ${surname}`; }
  else { en = `Rep. ${surname}`; es = `${female ? "La representante" : "El representante"} ${surname}`; }
  return { en, es, surname };
}

export function userPrompt(st, bill = {}) {
  const ref = referenceForms(st);
  const title = bill.short_title || bill.title;
  return [
    `Measure: ${billLabel[st.bill_type] ?? st.bill_type} ${st.number}, ${ordinal(st.congress)} Congress${title ? ` — ${title}` : ""}`,
    `Chamber: ${st.chamber === "senate" ? "Senate" : "House of Representatives"}; Congressional Record of ${longDate(st.record_date)}`,
    `Speaker, as printed in the Record: ${st.printed_name}`,
    `English reference form: ${ref.en} (later sentences: "${ref.surname} also said")`,
    `Spanish reference form: ${ref.es} (later sentences: "${ref.surname} también dijo que")`,
    "",
    "Statement:",
    st.text,
  ].join("\n");
}

const words = (s) => String(s).split(/\s+/).filter(Boolean).length;
const sentenceCount = (s) => String(s).split(/(?<=[.?!]["”']?)\s+(?=[A-Z¿¡"“])/).filter((x) => x.trim()).length;

// The model's reply -> {summary_en, summary_es}, or null if it isn't what was asked (wrong form).
export function parseReply(text, st) {
  const m = String(text ?? "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  let j;
  try { j = JSON.parse(m[0]); } catch { return null; }
  const en = typeof j.summary_en === "string" ? j.summary_en.trim() : "";
  let es = typeof j.summary_es === "string" ? j.summary_es.trim() : "";
  es = es.charAt(0).toUpperCase() + es.slice(1);   // a sentence starts with a capital in Spanish too
  if (!en || !es) return null;
  if (words(en) < 30 || words(en) > 95) return null;       // well outside 45-75: not what was asked
  if (sentenceCount(en) > 4) return null;
  if (st) {
    const ref = referenceForms(st);
    if (!en.startsWith(`${ref.en} said`)) return null;
    if (!es.startsWith(`${ref.es} dijo`)) return null;
  }
  return { summary_en: en, summary_es: es };
}

export function checkPrompt(st, bill, s) {
  return `${userPrompt(st, bill)}\n\nAI summary (English):\n${s.summary_en}\n\nAI summary (Spanish):\n${s.summary_es}`;
}
// check_notes is a list of problems; tolerate an object or a string (a hand-edited row once crashed the run).
export function notesList(notes) {
  if (Array.isArray(notes)) return notes.map(String);
  if (notes && typeof notes === "object") return Object.values(notes).flat().map(String);
  return notes ? [String(notes)] : [];
}
export function rewritePrompt(st, bill, problems) {
  return `${userPrompt(st, bill)}\n\nA reviewer found these problems in an earlier summary of this statement. Write a new summary that avoids them:\n${problems.map((p) => `- ${p}`).join("\n")}`;
}

export const stKey = (r) => `${r.vote_id}|${r.party}`;

// The AI checker's verdict combined with the code lint (floorLint.mjs): either failing fails.
export function combinedCheck(modelCheck, summary, st) {
  const lint = lintSummary(summary, referenceForms(st));
  const problems = [...(modelCheck?.problems ?? []), ...lint.map((p) => `[lint] ${p}`)];
  return { ok: !!modelCheck?.ok && lint.length === 0, problems, lint };
}

// What to send. statements: rows; stored: Map key -> summary row; inFlight: Set of keys.
export function planWork({ statements, stored, inFlight = new Set(), redo = false, newSummaries = true }) {
  const plan = { summarize: [], check: [], rewrite: [], skipped: { tooLong: 0 } };
  for (const st of statements) {
    const k = stKey(st);
    if (inFlight.has(k)) continue;
    if (st.text.length > MAX_CHARS) { plan.skipped.tooLong++; continue; }
    const hash = st.text_hash ?? textHash(st.text);
    const row = stored.get(k);
    if (row && row.source_hash !== hash) { if (newSummaries) plan.summarize.push({ st, hash, reason: "changed" }); continue; }
    if (row && !redo) {
      if (row.status === "unchecked") plan.check.push({ st, hash, row });
      else if (row.status === "flagged") plan.rewrite.push({ st, hash, row });
      continue;
    }
    if (newSummaries) plan.summarize.push({ st, hash, reason: row ? "redo" : "new" });
  }
  return plan;
}

const KEYS = ["vote_id", "party"];
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o[k]]));
const summaryParams = (content) => ({ model: MODEL, max_tokens: 8000, output_config: { effort: "low" }, system: SYSTEM, messages: [{ role: "user", content }] });
const checkParams = (content) => ({ model: CHECK_MODEL, max_tokens: 8000, system: CHECK_SYSTEM, messages: [{ role: "user", content }] });

async function mapLimit(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

// Send one batch and wait for it (print-only sampling, which keeps everything in memory).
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
const replyText = (r) => r?.result?.type === "succeeded" ? (r.result.message.content?.find((c) => c.type === "text")?.text ?? "") : null;

// --from-file --print-only: summaries, checks, and one rewrite round, printed; nothing written.
async function sample(statements, bills) {
  const tag = (st) => `${st.vote_id} ${st.party} ${st.printed_name} (${st.record_date})`;
  const write = async (items) => {
    const res = await runBatch(items.map((it, i) => ({ custom_id: `s${i}`, params: summaryParams(it.prompt) })));
    return items.map((it, i) => ({ ...it, summary: parseReply(replyText(res[`s${i}`]), it.st), raw: replyText(res[`s${i}`]) }));
  };
  const check = async (items) => {
    const res = await runBatch(items.map((it, i) => ({ custom_id: `c${i}`, params: checkParams(checkPrompt(it.st, bills.get(it.st.vote_id), it.summary)) })));
    return items.map((it, i) => {
      const model = parseCheck(replyText(res[`c${i}`]));
      return { ...it, check: model ? combinedCheck(model, it.summary, it.st) : null };
    });
  };
  let items = await write(statements.map((st) => ({ st, prompt: userPrompt(st, bills.get(st.vote_id)) })));
  for (const it of items.filter((x) => !x.summary)) console.log(`unusable reply for ${tag(it.st)}: ${JSON.stringify(String(it.raw).slice(0, 1200))}`);
  items = await check(items.filter((it) => it.summary));
  const flagged = items.filter((it) => !it.check?.ok);
  let redone = flagged.length ? await write(flagged.map((it) => ({ st: it.st, prompt: rewritePrompt(it.st, bills.get(it.st.vote_id), it.check?.problems ?? []), first: it }))) : [];
  redone = redone.filter((it) => it.summary).length ? await check(redone.filter((it) => it.summary)) : [];
  const final = new Map(items.map((it) => [stKey(it.st), { ...it, status: it.check?.ok ? "passed" : "flagged" }]));
  for (const it of redone) final.set(stKey(it.st), { ...it, status: it.check?.ok ? "passed (rewritten)" : "held", firstProblems: it.first?.check?.problems });
  for (const st of statements) {
    const f = final.get(stKey(st));
    console.log(`\n=== ${tag(st)} — ${f ? f.status : "no usable reply"}`);
    if (!f) continue;
    if (f.firstProblems?.length) console.log(`first draft problems: ${JSON.stringify(f.firstProblems)}`);
    console.log(`EN: ${f.summary.summary_en}\nES: ${f.summary.summary_es}`);
    if (f.check?.problems?.length) console.log(`check: ${JSON.stringify(f.check.problems)}`);
  }
  const passed = [...final.values()].filter((f) => f.status.startsWith("passed")).length;
  console.log(`\n${statements.length} statements; ${passed} passed, ${final.size - passed} not passed, ${statements.length - final.size} without a usable reply`);
}

// Collect finished batches (database mode). Items: s (summary), r (rewrite), c (check).
async function collect(db) {
  const { data: open, error } = await db.from("ai_batches").select("id,model,items").eq("job", JOB).eq("status", "sent");
  if (error) throw new Error(`read ai_batches: ${error.message}`);
  const t = { written: 0, passed: 0, flagged: 0, held: 0, failed: 0, pending: 0 };
  for (const b of open) {
    const res = await anthropic(`/${b.id}`);
    if (!res.ok) throw new Error(`batch ${b.id}: HTTP ${res.status}`);
    const info = await res.json();
    if (info.processing_status !== "ended") { t.pending++; console.log(`batch ${b.id}: ${info.processing_status}`, info.request_counts); continue; }
    const out = await anthropic(info.results_url);
    if (!out.ok) throw new Error(`batch ${b.id} results: HTTP ${out.status}`);
    const summaries = [], checks = [];
    let bad = 0, inTok = 0, outTok = 0;
    for (const line of (await out.text()).split("\n")) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      const item = b.items[r.custom_id];
      if (!item) continue;
      if (r.result?.type !== "succeeded") { bad++; console.log(`${r.custom_id}: ${r.result?.type} ${r.result?.error?.type ?? ""}`); continue; }
      const msg = r.result.message;
      inTok += msg.usage?.input_tokens ?? 0; outTok += msg.usage?.output_tokens ?? 0;
      const raw = msg.content?.find((c) => c.type === "text")?.text ?? "";
      const parsed = item.kind === "c" ? parseCheck(raw) : parseReply(raw, item.ref);
      if (!parsed) { bad++; console.log(`${r.custom_id}: reply was not the expected form (${item.vote_id} ${item.party}): ${JSON.stringify(raw.replace(/\s+/g, " ").slice(0, 200))}`); continue; }
      if (item.kind === "c") checks.push({ item, ...parsed });
      else summaries.push({ ...pick(item, KEYS), source_hash: item.source_hash, ...parsed, model: b.model, batch_id: b.id,
        published: false, status: "unchecked", attempts: item.attempts ?? 1, check_notes: item.kind === "r" ? item.problems : null, check_model: null });
    }
    await upsertBatches(db, "floor_statement_summaries", summaries, KEYS.join(","), 200);
    await mapLimit(checks, 8, async (c) => {
      const { item } = c;
      const { ok, problems } = combinedCheck(c, item.summary, item.ref);
      const status = ok ? "passed" : (item.attempts ?? 1) >= 2 ? "held" : "flagged";
      let q = db.from("floor_statement_summaries").update({ status, published: status === "passed", check_notes: problems.length ? problems : null, check_model: b.model });
      for (const k of KEYS) q = q.eq(k, item[k]);
      const { error: e } = await q.eq("attempts", item.attempts ?? 1).eq("batch_id", item.summary_batch).eq("source_hash", item.source_hash);
      if (e) throw new Error(`update check: ${e.message}`);
      t[status]++;
    });
    const counts = { written: summaries.length, checked: checks.length, failed: bad, input_tokens: inTok, output_tokens: outTok };
    await db.from("ai_batches").update({ status: "collected", collected_at: new Date().toISOString(), counts }).eq("id", b.id);
    console.log(`batch ${b.id}: collected`, counts);
    t.written += summaries.length; t.failed += bad;
  }
  return t;
}

async function billMap(db, statements) {
  const out = new Map();
  if (!db) return out;
  const keys = [...new Set(statements.map((s) => `${s.congress}|${s.bill_type}|${s.number}`))];
  for (let i = 0; i < keys.length; i += 80) {
    const or = keys.slice(i, i + 80).map((k) => { const [c, t, n] = k.split("|"); return `and(congress.eq.${c},bill_type.eq.${t},number.eq.${n})`; }).join(",");
    const { data, error } = await db.from("bills").select("congress,bill_type,number,title,short_title").or(or);
    if (error) throw new Error(`read bills: ${error.message}`);
    const byKey = new Map(data.map((b) => [`${b.congress}|${b.bill_type}|${b.number}`, b]));
    for (const s of statements) { const b = byKey.get(`${s.congress}|${s.bill_type}|${s.number}`); if (b) out.set(s.vote_id, b); }
  }
  return out;
}

function estimate(plan) {
  // ~4 characters per token. Output (low-effort thinking plus both languages) and the check pass
  // as sized for the bill summaries, plus a rewrite and a second check for ~25%.
  const n = plan.summarize.length;
  const chars = plan.summarize.reduce((a, w) => a + w.st.text.length, 0);
  const inTok = Math.round((n * (SYSTEM.length + CHECK_SYSTEM.length + 800) + 2 * chars) / 4 * 1.25);
  const outTok = Math.round(n * (900 + 900) * 1.25);
  console.log(`estimate for ${n} new summaries with their checks: ~${(inTok / 1e6).toFixed(2)}M input, ~${(outTok / 1e6).toFixed(2)}M output tokens; ` +
    `~$${((inTok * PRICE_IN + outTok * PRICE_OUT) / 1e6).toFixed(2)} at $${PRICE_IN}/$${PRICE_OUT} per million (batch)`);
}

async function send(db, { newSummaries }) {
  const statements = await fetchAll(db, "floor_statements", "vote_id,party,congress,bill_type,number,chamber,printed_name,last_name,state,record_date,text,text_hash");
  const stored = new Map((await fetchAll(db, "floor_statement_summaries", "vote_id,party,source_hash,status,attempts,check_notes,summary_en,summary_es,batch_id")).map((r) => [stKey(r), r]));
  const inFlight = new Set();
  const { data: open } = await db.from("ai_batches").select("items").eq("job", JOB).eq("status", "sent");
  for (const b of open ?? []) for (const it of Object.values(b.items)) inFlight.add(stKey(it));
  const bills = await billMap(db, statements);
  const plan = planWork({ statements, stored, inFlight, redo: REDO, newSummaries });
  const requests = [], items = {};
  const add = (kind, item, params) => { const id = `${kind}${requests.length}`; items[id] = { kind, ...item }; requests.push({ custom_id: id, params }); };
  const base = ({ st, hash }) => ({ ...pick(st, KEYS), source_hash: hash, ref: pick(st, ["printed_name", "last_name", "chamber", "state"]) });
  for (const w of plan.summarize) { if (requests.length >= MAX_REQUESTS) break; add("s", { ...base(w), attempts: 1 }, summaryParams(userPrompt(w.st, bills.get(w.st.vote_id)))); }
  for (const w of plan.check) {
    if (requests.length >= MAX_REQUESTS) break;
    // The summary rides along so the lint can run on it when the check comes back.
    add("c", { ...base(w), attempts: w.row.attempts, summary_batch: w.row.batch_id, summary: pick(w.row, ["summary_en", "summary_es"]) }, checkParams(checkPrompt(w.st, bills.get(w.st.vote_id), w.row)));
  }
  for (const w of plan.rewrite) { if (requests.length >= MAX_REQUESTS) break; const problems = notesList(w.row.check_notes); add("r", { ...base(w), attempts: (w.row.attempts ?? 1) + 1, problems }, summaryParams(rewritePrompt(w.st, bills.get(w.st.vote_id), problems))); }
  console.log(`${statements.length} statements; ${requests.length} requests: ${plan.summarize.length} summaries, ${plan.check.length} checks, ${plan.rewrite.length} rewrites; ${plan.skipped.tooLong} too long to summarize`);
  if (!requests.length) return { sent: 0 };
  if (DRY) { estimate(plan); console.log("dry run: first request:\n" + JSON.stringify(requests[0], null, 2).slice(0, 3000)); return { sent: 0 }; }
  const res = await anthropic("", { method: "POST", body: JSON.stringify({ requests }) });
  if (!res.ok) throw new Error(`send batch: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  const batch = await res.json();
  const { error } = await db.from("ai_batches").insert({ id: batch.id, job: JOB, model: MODEL, items });
  if (error) throw new Error(`record batch ${batch.id}: ${error.message}`);
  console.log(`sent batch ${batch.id} with ${requests.length} requests`);
  return { sent: requests.length };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  if (FROM_FILE) {
    // A floor-debates dry run's statements: price them, or (print-only) sample them. No writes.
    const { statements } = JSON.parse(readFileSync(FROM_FILE, "utf8"));
    let db = null;
    try { db = getClient({ readOnly: true }); } catch { db = null; }
    const bills = await billMap(db, statements);
    const plan = planWork({ statements, stored: new Map() });
    console.log(`${statements.length} statements from ${FROM_FILE}; ${plan.skipped.tooLong} too long to summarize`);
    estimate(plan);
    if (PRINT_ONLY) {
      if (!KEY) throw new Error("ANTHROPIC_API_KEY must be set to sample summaries");
      await sample(plan.summarize.map((w) => w.st), bills);
    } else if (plan.summarize[0]) {
      console.log("first request:\n" + JSON.stringify(summaryParams(userPrompt(plan.summarize[0].st, bills.get(plan.summarize[0].st.vote_id))), null, 2).slice(0, 3000));
    }
  } else {
    if (!KEY && !DRY) throw new Error("ANTHROPIC_API_KEY must be set");
    const db = getClient();
    const work = async () => {
      const until = Date.now() + WAIT_MIN * 60_000;
      const total = { written: 0, passed: 0, flagged: 0, held: 0, failed: 0 };
      let first = true;
      for (;;) {
        const c = DRY ? { pending: 0 } : await collect(db);
        for (const k of Object.keys(total)) total[k] += c[k] ?? 0;
        const s = COLLECT_ONLY || c.pending ? { sent: 0 } : await send(db, { newSummaries: first });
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
