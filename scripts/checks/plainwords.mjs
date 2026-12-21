// Plain-words check (presentation principle 5, #42): sentences in interface text stay under about 25
// words, in English and in Spanish. Reads every tr("en", "es") and t("en", "es") pair in src/ with
// literal strings (template literals count; ${...} counts as one word), splits each into sentences,
// and lists any over 25 words with its file and line. Methods pages are long prose and are skipped.
//
// The current long sentences are in scripts/checks/plainwords-baseline.json; only new ones fail, so the
// list can be worked down over time, Spanish first. --update rewrites the baseline.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";

const MAX = 25, ROOT = "src", BASE = "scripts/checks/plainwords-baseline.json";
const SKIP = /(^|\/)Methods(Es)?\.jsx$/;
const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.(jsx?|mjs)$/.test(f) ? [p] : []; });
// A string literal: "...", '...' or `...` (no nested backticks).
const STR = String.raw`("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60)`;
const PAIR = new RegExp(String.raw`\b(?:tr|t)\(\s*${STR}\s*,\s*${STR}`, "g");
const unq = (s) => s.slice(1, -1).replace(/\$\{[^}]*\}/g, "X").replace(/\\n/g, " ").replace(/\\(.)/g, "$1");
const sentences = (s) => s.split(/(?<=[.!?:;])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"(])/).map((x) => x.trim()).filter(Boolean);
const words = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const id = (file, lang, s) => createHash("sha1").update(`${file}|${lang}|${s}`).digest("hex").slice(0, 12);

const found = [];
for (const f of files(ROOT)) {
  const rel = relative(".", f).replaceAll("\\", "/");
  if (SKIP.test(rel)) continue;
  const src = readFileSync(f, "utf8");
  for (const m of src.matchAll(PAIR)) {
    const line = src.slice(0, m.index).split("\n").length;
    for (const [lang, raw] of [["en", m[1]], ["es", m[2]]]) {
      for (const s of sentences(unq(raw))) {
        const n = words(s);
        if (n > MAX) found.push({ id: id(rel, lang, s), file: rel, line, lang, words: n, text: s.slice(0, 100) });
      }
    }
  }
}
const update = process.argv.includes("--update");
if (update) {
  writeFileSync(BASE, JSON.stringify(found.map((x) => x.id).sort(), null, 1) + "\n");
  console.log(`baseline: ${found.length} long sentences (${found.filter((x) => x.lang === "en").length} English, ${found.filter((x) => x.lang === "es").length} Spanish)`);
  process.exit(0);
}
let base = new Set();
try { base = new Set(JSON.parse(readFileSync(BASE, "utf8"))); } catch { /* no baseline yet */ }
const fresh = found.filter((x) => !base.has(x.id));
console.log(`${found.length} sentences over ${MAX} words (${found.filter((x) => x.lang === "en").length} English, ${found.filter((x) => x.lang === "es").length} Spanish); ${found.length - fresh.length} in the baseline.`);
for (const x of fresh) console.log(`NEW ${x.file}:${x.line} [${x.lang}, ${x.words} words] ${x.text}`);
if (fresh.length) { console.log(`${fresh.length} new long sentence(s): split them, keeping every condition, or run with --update.`); process.exit(1); }
