import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  courtRoster, sittingOn, parseOpinionList, listDate, cleanText, isRunningHead, findOpinionLine, parseOpinionLine,
  positions, voteSplit, opinionKind, parseHeading, segmentOpinions, perCuriamParsed, perCuriamLine, caseFacts,
  extractSyllabus, disposition, constitutionRefs, joinedClauses,
} from "../scripts/ingest/courtParse.mjs";
import { readCase, currentTerm } from "../scripts/ingest/court-opinions.mjs";
import { opinionRefs, lintOpinionSummary, lintCaseSummary } from "../scripts/ingest/courtLint.mjs";
import { parseOpinionReply, parseCaseReply, workItems, normalizeOpeners, CASE_SYSTEM, OP_SYSTEM } from "../scripts/ingest/court-summaries.mjs";
import { justiceCounts, splitLabel, rosterMap, constitutionRefLabel, positionLabel } from "../src/lib/court.js";

const file = JSON.parse(readFileSync("public/data/justices.json", "utf8"));
const roster = courtRoster(file);
const sitting = sittingOn(roster, "2024-06-28");
const posOf = (line, opts) => {
  const p = parseOpinionLine(line, roster);
  const r = positions(p, sitting, opts);
  return { ...r, by: Object.fromEntries(r.positions.map((x) => [x.justice, x.position])), parsed: p };
};

test("roster keys and sitting justices", () => {
  assert.deepEqual(roster.map((j) => j.key), ["roberts", "thomas", "alito", "sotomayor", "kagan", "gorsuch", "kavanaugh", "barrett", "jackson"]);
  assert.equal(sitting.length, 9);
  assert.equal(sittingOn(roster, "2022-01-01").some((j) => j.key === "jackson"), false);
});

test("opinion list rows: dates, docket, PDF link, the list's one-sentence summary", () => {
  const html = `<table><tr><th>R-</th></tr>
    <tr><td>59</td><td>7/01/24</td><td>22-1008</td><td><a href='/opinions/23pdf/603us1r59_4fci.pdf' target='_blank' title="An APA claim doesn&#39;t accrue until injury.">Corner Post, Inc. v. Board of Governors</a></td><td>AB</td><td><span>603 U.S. 799</span></td></tr>
    <tr><td>60</td><td>8/16/24</td><td>24A78</td><td><a href='/opinions/23pdf/603us1r60_32q3.pdf'>Department of Education v. Louisiana</a></td><td>PC</td><td>603 U.S. 866</td></tr></table>`;
  const rows = parseOpinionList(html, "https://www.supremecourt.gov/opinions/slipopinion/23");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].decided, "2024-07-01");
  assert.equal(rows[0].pdf_url, "https://www.supremecourt.gov/opinions/23pdf/603us1r59_4fci.pdf");
  assert.equal(rows[0].list_summary, "An APA claim doesn't accrue until injury.");
  assert.equal(rows[1].author_initials, "PC");
  assert.equal(listDate("6/27/25"), "2025-06-27");
  assert.equal(currentTerm(new Date("2026-12-01")), 2026);
  assert.equal(currentTerm(new Date("2026-06-30")), 2025);
});

test("running heads are removed, opinion headings kept", () => {
  for (const l of ["Cite as: 601 U. S. 294 (2024)                    297", "Syllabus", "Opinion of the Court", "804    CORNER POST, INC. v. BOARD OF GOVERNORS, FRS", "Kagan, J., dissenting", "KAGAN, J., dissenting", "OCTOBER TERM, 2023 799", "12"]) assert.equal(isRunningHead(l), true, l);
  for (const l of ["Justice Kagan, dissenting.", "PER CURIAM.", "Per Curiam.", "The Court held that the statute applies."]) assert.equal(isRunningHead(l), false, l);
  assert.equal(cleanText("a\fCite as: 605 U. S. 1 (2025) 5\nb Page Proof Pending Publication c"), "a\nb   c");
});

test("the line: simple 6-3 with concurrence and dissent (Corner Post)", () => {
  const r = posOf("Barrett, J., delivered the opinion of the Court, in which Roberts, C. J., and Thomas, Alito, Gorsuch, and Kavanaugh, JJ., joined. Kavanaugh, J., filed a concurring opinion, post, p. 826. Jackson, J., filed a dissenting opinion, in which Sotomayor and Kagan, JJ., joined, post, p. 843.");
  assert.deepEqual(r.problems, []);
  assert.equal(r.by.barrett, "majority");
  assert.equal(r.by.kavanaugh, "concurring");
  assert.equal(r.by.jackson, "dissenting");
  assert.equal(r.by.sotomayor, "dissenting");
  assert.equal(voteSplit(r.positions).label, "6–3");
  assert.equal(r.positions.find((p) => p.justice === "barrett").wrote_court_opinion, true);
});

test("the line: partial joins, opinion concurring in part, two dissents (Trump v. United States)", () => {
  const r = posOf("Roberts, C. J., delivered the opinion of the Court, in which Thomas, Alito, Gorsuch, and Kavanaugh, JJ., joined in full, and in which Barrett, J., joined except as to Part III–C. Thomas, J., filed a concurring opinion, post, p. 643. Barrett, J., filed an opinion concurring in part, post, p. 650. Sotomayor, J., filed a dissenting opinion, in which Kagan and Jackson, JJ., joined, post, p. 657. Jackson, J., filed a dissenting opinion, post, p. 686.");
  assert.deepEqual(r.problems, []);
  assert.equal(r.by.barrett, "concurring");
  assert.match(r.positions.find((p) => p.justice === "barrett").detail, /except as to Part III–C/);
  assert.equal(r.by.thomas, "concurring");
  assert.equal(voteSplit(r.positions).label, "6–3");
});

test("the line: slip-opinion capitals read the same", () => {
  const r = posOf("ROBERTS, C. J., delivered the opinion of the Court, in which THOMAS, ALITO, GORSUCH, KAVANAUGH, and BARRETT, JJ., joined. KAGAN, J., filed a dissenting opinion, in which SOTOMAYOR and JACKSON, JJ., joined.");
  assert.deepEqual(r.problems, []);
  assert.equal(r.by.kagan, "dissenting");
  assert.equal(r.by.roberts, "majority");
});

test("the line: took no part in one of two consolidated cases (Loper Bright)", () => {
  const r = posOf("Roberts, C. J., delivered the opinion of the Court, in which Thomas, Alito, Gorsuch, Kavanaugh, and Barrett, JJ., joined. Thomas, J., post, p. 413, and Gorsuch, J., post, p. 416, filed concurring opinions. Kagan, J., filed a dissenting opinion, in which Sotomayor, J., joined, and in which Jackson, J., joined as it applies to No. 22–1219, post, p. 448. Jackson, J., took no part in the consideration or decision of the case in No. 22–451.");
  assert.deepEqual(r.problems, []);
  assert.equal(r.by.gorsuch, "concurring");
  assert.equal(r.by.jackson, "dissenting");
  assert.match(r.positions.find((p) => p.justice === "jackson").detail, /took no part .* No\. 22–451/);
  assert.equal(r.parsed.writings.length, 3);
});

test("the line: unanimous; all other Members; separate 'joined that opinion' sentence; semicolons", () => {
  let r = posOf("Jackson, J., delivered the opinion for a unanimous Court. Thomas, J., filed a concurring opinion, in which Gorsuch, J., joined.");
  assert.deepEqual(r.problems, []);
  assert.equal(voteSplit(r.positions).label, "9–0");
  assert.equal(r.by.gorsuch, "concurring");
  r = posOf("Sotomayor, J., delivered the opinion of the Court, in which all other Members joined, except Alito, J., who took no part in the consideration or decision of the case.");
  assert.deepEqual(r.problems, []);
  assert.equal(r.by.alito, "no_part");
  assert.equal(voteSplit(r.positions).label, "8–0");
  r = posOf("Alito, J., announced the judgment of the Court and delivered the opinion of the Court except as to Part III–A. Roberts, C. J., and Thomas and Kavanaugh, JJ., joined that opinion in full, and Gorsuch and Barrett, JJ., joined except for Part III–A. Thomas, J., filed a concurring opinion. Kagan, J., filed a dissenting opinion, in which Sotomayor and Jackson, JJ., joined.");
  assert.deepEqual(r.problems, []);
  assert.equal(r.by.gorsuch, "majority");
  assert.equal(voteSplit(r.positions).label, "6–3");
  const g = joinedClauses("Alito and Gorsuch, JJ·, joined that opinion in full; Roberts, C· J·, and Kavanaugh, J·, joined all but Part III; and Barrett, J·, joined Parts I, II–A, and II–B");
  assert.equal(g.length, 3);
  assert.match(g[2].names, /Barrett/);
});

test("the line: anything unread holds the case for review instead of guessing", () => {
  let r = posOf("Jackson, J., delivered the opinion of the Court with respect to Parts I, II, III, IV–A, and IV–B, and an opinion with respect to Part IV–C, in which Roberts, C. J., and Sotomayor and Kagan, JJ., joined. Gorsuch, J., filed an opinion concurring in part.");
  assert.ok(r.problems.length > 0);
  r = posOf("Barrett, J., delivered the opinion of the Court, in which Roberts, C. J., and Smith, Alito, Gorsuch, and Kavanaugh, JJ., joined.");
  assert.ok(r.problems.some((p) => /unknown name "Smith"/.test(p)));
});

test("opinion kinds", () => {
  assert.equal(opinionKind("a dissenting opinion"), "dissent");
  assert.equal(opinionKind("an opinion concurring in the judgment"), "concur_judgment");
  assert.equal(opinionKind("an opinion concurring in part and concurring in the judgment"), "concur_part_judgment");
  assert.equal(opinionKind("an opinion concurring in the judgment in part and dissenting in part"), "concur_dissent_in_part");
  assert.equal(opinionKind("an opinion dissenting in part"), "concur_dissent_in_part");
  assert.equal(opinionKind("a concurring opinion"), "concurrence");
});

test("finding the line in the syllabus text and stopping before counsel", () => {
  const t = "Held: something. Pp. 7–9.\n80 F. 4th 346, affirmed.\nBarrett, J., delivered the opinion of the Court, in which Roberts,\nC. J., and Thomas, Alito, Kagan, Gorsuch, and Kavanaugh, JJ., joined.\nJackson, J., filed a dissenting opinion, in which Sotomayor, J., joined,\npost, p. 20.\nMelissa Arbus Sherry argued the cause for petitioners.";
  const line = findOpinionLine(t);
  assert.equal(line, "Barrett, J., delivered the opinion of the Court, in which Roberts, C. J., and Thomas, Alito, Kagan, Gorsuch, and Kavanaugh, JJ., joined. Jackson, J., filed a dissenting opinion, in which Sotomayor, J., joined, post, p. 20.");
});

test("headings of separate opinions", () => {
  assert.deepEqual(parseHeading("Justice Alito, concurring.", roster), { kind: "concurrence", description: "concurring", authors: ["alito"], joins: [] });
  const h = parseHeading("Justice Kagan, with whom Justice Sotomayor joins, and with whom Justice Jackson joins as it applies to No. 22–1219, dissenting.", roster);
  assert.deepEqual(h.joins, [{ justice: "sotomayor", limit: null }, { justice: "jackson", limit: "as it applies to No. 22–1219" }]);
  assert.deepEqual(parseHeading("JUSTICE SOTOMAYOR, JUSTICE KAGAN, and JUSTICE JACKSON, concurring in the judgment.", roster).authors, ["sotomayor", "kagan", "jackson"]);
  assert.deepEqual(parseHeading("THE CHIEF JUSTICE, concurring.", roster).authors, ["roberts"]);
  assert.equal(parseHeading("Justice Nobody, dissenting.", roster), null);
  // Headings break across lines (even mid-word) and carry footnote marks.
  const seg = segmentOpinions("x\nJustice Kagan delivered the opinion of the Court.\nb\nJustice Alito, with whom The Chief Justice joins, con-\ncurring in the judgment.\nc\nJustice Kagan, with whom Justice Sotomayor and\nJustice Jackson join,* dissenting.\nd\n", roster);
  assert.deepEqual(seg.opinions.map((o) => `${o.kind}:${o.authors}:${o.joins.map((j) => j.justice)}`), ["court:kagan:", "concur_judgment:alito:roberts", "dissent:kagan:sotomayor,jackson"]);
});

test("segmenting a per curiam with a dissent and a noted vote", () => {
  const t = "Syllabus\nstuff\nPER CURIAM.\nThe application is granted.\nIt is so ordered.\nJUSTICE JACKSON would deny the application for stay.\nJUSTICE SOTOMAYOR, with whom JUSTICE KAGAN joins,\ndissenting.\nI respectfully dissent.\n";
  const seg = segmentOpinions(t, roster);
  assert.deepEqual(seg.opinions.map((o) => o.kind), ["per_curiam", "dissent"]);
  assert.equal(seg.opinions[1].text, "I respectfully dissent.");
  assert.deepEqual(seg.noted.map((n) => [n.justice, n.text]), [["jackson", "would deny the application for stay"]]);
  const r = positions(perCuriamParsed(seg), sitting, { perCuriam: true });
  const by = Object.fromEntries(r.positions.map((x) => [x.justice, x.position]));
  assert.equal(by.jackson, "dissenting");
  assert.equal(by.kagan, "dissenting");
  assert.equal(by.roberts, "majority");
  assert.equal(voteSplit(r.positions).label, "6–3");
  assert.match(perCuriamLine(seg), /^PER CURIAM\. JUSTICE SOTOMAYOR, with whom JUSTICE KAGAN joins, dissenting\. JUSTICE JACKSON would deny/);
});

test("a whole case read end to end, with the line checked against the headings", () => {
  const raw = [
    "OCTOBER TERM, 2023 799", "Syllabus", "CORNER POST, INC. v. BOARD OF GOVERNORS", "certiorari to the united states court of appeals for the eighth circuit",
    "No. 22–1008. Argued February 20, 2024—Decided July 1, 2024", "Corner Post sued.", "Held: An APA claim does not accrue until injury. The Fourteenth Amendment is not at issue. Pp. 807–825.",
    "55 F. 4th 634, reversed and remanded.", "Barrett, J., delivered the opinion of the Court, in which Roberts, C. J., and Thomas, Alito, Gorsuch, and Kavanaugh, JJ., joined. Kavanaugh, J., filed a concurring opinion, post, p. 826. Jackson, J., filed a dissenting opinion, in which Sotomayor and Kagan, JJ., joined, post, p. 843.",
    "Bryan Weir argued the cause for petitioner.", "Justice Barrett delivered the opinion of the Court.", "The opinion text.",
    "\fCite as: 603 U. S. 799 (2024) 826", "Kavanaugh, J., concurring", "Justice Kavanaugh, concurring.", "Concurrence text.",
    "Justice Jackson, with whom Justice Sotomayor and Justice Kagan join, dissenting.", "Dissent text.", "Reporter’s Note", "x",
  ].join("\n");
  const row = { docket: "22-1008", decided: "2024-07-01", author_initials: "AB", list_number: 59, case_name: "Corner Post", citation: null, pdf_url: "u", list_summary: null };
  const r = readCase(row, 2023, raw, roster);
  assert.deepEqual(r.problems, []);
  assert.equal(r.kase.parse_status, "ok");
  assert.equal(r.kase.argued, "2024-02-20");
  assert.equal(r.kase.disposition, "reversed and remanded");
  assert.deepEqual(r.kase.constitution_refs, ["amend14"]);
  assert.match(r.kase.syllabus, /^CORNER POST/);
  assert.match(r.kase.syllabus, /Held: An APA claim/);
  assert.deepEqual(r.opinions.map((o) => `${o.kind}:${o.authors}`), ["court:barrett", "concurrence:kavanaugh", "dissent:jackson"]);
  assert.equal(r.texts[2].text, "Dissent text.");
  assert.equal(r.kase.vote_majority, 6);
  // A heading the line doesn't name holds the case for review.
  const r2 = readCase(row, 2023, raw.replace("Kavanaugh, J., filed a concurring opinion, post, p. 826. ", ""), roster);
  assert.equal(r2.kase.parse_status, "review");
});

test("case facts, disposition and Constitution references", () => {
  assert.deepEqual(caseFacts("No. 23–939. Argued April 25, 2024—Decided July 1, 2024"), { argued: "2024-04-25", decided_text: "2024-07-01", proceeding: null });
  assert.equal(disposition("Held: x.\n91 F. 4th 1173, vacated and remanded."), "vacated and remanded");
  assert.equal(disposition("Held: x.\nCertiorari granted; vacated and remanded."), "Certiorari granted; vacated and remanded");
  assert.deepEqual(constitutionRefs("the Second Amendment and the Fourteenth Amendment; Art. I, § 8; Art. VI"), ["amend14", "amend2", "art1-s8"]);
  assert.equal(extractSyllabus("no heading here", null), null);
});

// ---- summaries --------------------------------------------------------------------------------

test("reference forms for each kind of opinion", () => {
  assert.equal(opinionRefs({ kind: "court", authors: ["barrett"] }, roster).en, "Justice Barrett wrote for the Court that");
  assert.equal(opinionRefs({ kind: "court", authors: ["barrett"] }, roster).es, "La magistrada Barrett escribió en nombre de la Corte que");
  assert.equal(opinionRefs({ kind: "dissent", authors: ["roberts"] }, roster).en, "Chief Justice Roberts wrote that");
  assert.equal(opinionRefs({ kind: "dissent", authors: ["thomas"] }, roster).es, "El magistrado Thomas escribió que");
  assert.equal(opinionRefs({ kind: "concur_judgment", authors: ["sotomayor", "kagan", "jackson"] }, roster).es, "Las magistradas Sotomayor, Kagan y Jackson escribieron que");
  assert.equal(opinionRefs({ kind: "per_curiam", authors: [] }, roster).en, "The Court wrote in an unsigned opinion that");
});

const good = {
  summary_en: "Justice Kagan wrote that the statute's text requires notice before the agency acts, and that the notice given here did not meet that requirement. Kagan also wrote that the agency's reading would let it skip a step Congress wrote into the law. Kagan also wrote that she would affirm the judgment of the court of appeals, which had ruled for the respondents.",
  summary_es: "La magistrada Kagan escribió que el texto de la ley exige aviso antes de que la agencia actúe, y que el aviso dado aquí no cumplió ese requisito. Kagan también escribió que la lectura de la agencia le permitiría saltarse un paso que el Congreso escribió en la ley. Kagan también escribió que confirmaría la sentencia del tribunal de apelaciones.",
};

test("opinion summary lint: passes a plain attributed summary, the same rules for every author", () => {
  const ref = opinionRefs({ kind: "dissent", authors: ["kagan"] }, roster);
  assert.deepEqual(lintOpinionSummary(good, ref, roster), []);
  const swapped = { summary_en: good.summary_en.replace(/Kagan/g, "Gorsuch").replace("Justice Gorsuch", "Justice Gorsuch"), summary_es: good.summary_es.replace(/La magistrada Kagan/, "El magistrado Gorsuch").replace(/Kagan/g, "Gorsuch") };
  assert.deepEqual(lintOpinionSummary(swapped, opinionRefs({ kind: "dissent", authors: ["gorsuch"] }, roster), roster), []);
});

test("opinion summary lint: refuses other justices, other verbs, rating words, labels", () => {
  const ref = opinionRefs({ kind: "dissent", authors: ["kagan"] }, roster);
  const bad = (en) => lintOpinionSummary({ ...good, summary_en: en }, ref, roster);
  assert.ok(bad(good.summary_en.replace("the agency's reading", "the majority's reading")).some((p) => /majority/.test(p)));
  assert.ok(bad(good.summary_en.replace("the agency's reading", "Justice Barrett's reading")).some((p) => /Barrett/.test(p)));
  assert.ok(bad(good.summary_en.replace("Kagan also wrote that the agency", "Kagan also wrote that the agency")).length === 0);
  assert.ok(bad(good.summary_en.replace("Kagan also wrote that she", "Kagan argued that she")).some((p) => /argued|begin/.test(p)));
  assert.ok(bad(good.summary_en.replace("requires notice", "clearly requires notice")).some((p) => /clearly/.test(p)));
  assert.deepEqual(bad(good.summary_en.replace("requires notice", "\"clearly\" requires notice")), []);
  assert.ok(bad(good.summary_en.replace("the respondents", "the conservative respondents")).some((p) => /conservative/.test(p)));
});

const caseSum = {
  question_en: "The question was whether a claim under the Administrative Procedure Act accrues when the agency acts or when the plaintiff is injured.",
  decision_en: "The Court held that such a claim accrues when the plaintiff is injured by final agency action.",
  reasoning_en: "The Court wrote that the statute's words \"right of action first accrues\" refer to when a plaintiff can sue. The Court said that a plaintiff cannot sue before being injured. The Court concluded that the six-year period runs from injury.",
  next_en: "The Court reversed the judgment of the court of appeals and remanded the case, which means it sent the case back to that court for further proceedings.",
  question_es: "La pregunta era cuándo nace una demanda bajo la Ley de Procedimiento Administrativo.",
  decision_es: "La Corte decidió que nace cuando el demandante sufre un daño por una acción final de la agencia.",
  reasoning_es: "La Corte escribió que las palabras de la ley se refieren a cuándo se puede demandar. La Corte dijo que no se puede demandar antes de sufrir un daño.",
  next_es: "La Corte revocó la sentencia del tribunal de apelaciones y devolvió el caso a ese tribunal.",
};

test("case summary lint", () => {
  assert.deepEqual(lintCaseSummary(caseSum, { disposition: "reversed and remanded", roster }), []);
  const p = (patch) => lintCaseSummary({ ...caseSum, ...patch }, { disposition: "reversed and remanded", roster });
  assert.ok(p({ decision_en: "The Court, in a landmark 6-3 ruling, held that such a claim accrues on injury." }).some((x) => /landmark/.test(x)));
  assert.ok(p({ decision_en: "The Court held 6-3 that such a claim accrues on injury." }).some((x) => /vote count/.test(x)));
  assert.ok(p({ reasoning_en: "Justice Barrett wrote that the words matter. The Court said more." }).some((x) => /Barrett|begin/.test(x)));
  assert.ok(p({ next_en: "The case goes back to the lower court." }).some((x) => /disposition/.test(x)));
  assert.ok(p({ next_en: "The Court reversed and remanded, which could affect millions of businesses." }).some((x) => /effects/.test(x)));
});

test("reply parsing and the prompts carry no party, president or ideology", () => {
  const ref = opinionRefs({ kind: "dissent", authors: ["kagan"] }, roster);
  assert.ok(parseOpinionReply(JSON.stringify(good), ref));
  assert.equal(parseOpinionReply(JSON.stringify({ ...good, summary_en: good.summary_en.replace("Justice Kagan", "Kagan") }), ref), null);
  assert.ok(parseCaseReply(JSON.stringify(caseSum)));
  assert.equal(normalizeOpeners("Justice Kagan wrote that x. She wrote that y.", "Kagan also wrote that", "en"), "Justice Kagan wrote that x. Kagan also wrote that y.");
  assert.equal(normalizeOpeners("La magistrada Kagan escribió que x. Escribió que y.", "Kagan también escribió que", "es"), "La magistrada Kagan escribió que x. Kagan también escribió que y.");
  for (const p of [CASE_SYSTEM, OP_SYSTEM]) {
    assert.doesNotMatch(p, /Trump|Biden|Obama|Bush/);
    assert.doesNotMatch(p.replace(/ideological or party labels \(conservative, liberal, progressive, Republican, Democratic\)/, ""), /\b(?:conservative|liberal)\b/i);
  }
  const cases = [{ term: 2023, docket: "22-1008", case_name: "X", decided: "2024-07-01", syllabus: "S", syllabus_hash: "h", disposition: "affirmed",
    opinions: [{ seq: 1, kind: "court", heading: "h", authors: ["barrett"], text_hash: "a" }, { seq: 2, kind: "dissent", heading: "h2", authors: ["jackson"], text_hash: "b" }],
    texts: new Map([[1, "court text"], [2, "dissent text"]]) }];
  const items = workItems(cases, roster);
  assert.deepEqual(items.map((w) => w.key), ["2023|22-1008", "2023|22-1008|1", "2023|22-1008|2"]);
  assert.match(items[2].prompt, /English reference form: "Justice Jackson wrote that"/);
});

// ---- site helpers -------------------------------------------------------------------------------

test("site helpers: split label, counts, labels", () => {
  assert.equal(splitLabel({ vote_majority: 5, vote_dissent: 3, vote_partial: 1 }), "5–4");
  assert.equal(splitLabel({ vote_majority: null }), null);
  const c = justiceCounts(
    [{ position: "majority" }, { position: "dissenting" }, { position: "concurring_in_judgment" }, { position: "no_part" }],
    [{ kind: "court", authors: ["kagan"] }, { kind: "dissent", authors: ["kagan"] }, { kind: "dissent", authors: ["sotomayor"] }], "kagan");
  assert.equal(c.cases, 4);
  assert.equal(c.participated, 3);
  assert.equal(c.majority_side, 2);
  assert.equal(c.wrote_court, 1);
  assert.deepEqual(c.wrote, { dissent: 1 });
  assert.equal(rosterMap(file).get("barrett").name, "Amy Coney Barrett");
  assert.equal(constitutionRefLabel("art1-s8"), "Article I, Section 8");
  assert.equal(positionLabel("concurring_in_judgment"), "Concurred in the judgment only");
});

import { uniqueDecisions, termOfDecision } from "../src/lib/court.js";
test("a decision stored under two terms is listed once, under the term its date falls in", () => {
  assert.equal(termOfDecision("2026-03-04"), 2025);
  assert.equal(termOfDecision("2025-10-06"), 2025);
  assert.equal(termOfDecision("2025-09-30"), 2024);
  const rows = [
    { term: 2026, docket: "25-1", decided: "2026-03-04", case_name: "FCC v. Brown" },
    { term: 2025, docket: "25-1", decided: "2026-03-04", case_name: "FCC v. Brown" },
    { term: 2026, docket: "26-9", decided: "2026-11-09", case_name: "Later case" },
  ];
  const out = uniqueDecisions(rows);
  assert.equal(out.length, 2);
  assert.deepEqual(out.map((r) => [r.docket, r.term, r.listTerm]), [["25-1", 2025, 2025], ["26-9", 2026, 2026]]);
});
