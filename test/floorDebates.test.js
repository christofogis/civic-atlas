import test from "node:test";
import assert from "node:assert/strict";
import {
  parseMods, htmlToText, blocks, turns, turnText, substantiveWords, isStatement, controllers, matchController,
  selectStatements, headingNamesMeasure, openingNamesMeasure, citeRe, rollMarker, isPassageQuestion, isDebateTitle,
  sentences, MIN_WORDS,
} from "../scripts/ingest/floorRecord.mjs";
import { SYSTEM, CHECK_SYSTEM, userPrompt, parseReply, referenceForms, planWork } from "../scripts/ingest/floor-summaries.mjs";

const words = (n, w = "word") => Array.from({ length: n }, () => w).join(" ");

// A cut-down package MODS in the shape GovInfo publishes (checked against CREC-2025-04-10).
const MODS = `<?xml version="1.0"?>
<mods xmlns="http://www.loc.gov/mods/v3">
  <relatedItem type="constituent" ID="id-CREC-2025-04-10-pt1-PgH1569-2">
    <titleInfo><title>SAFEGUARD AMERICAN VOTER ELIGIBILITY ACT</title></titleInfo>
    <part type="article"><extent unit="pages"><start>H1569</start><end>H1579</end></extent></part>
    <extension>
      <granuleClass>HOUSE</granuleClass>
      <accessId>CREC-2025-04-10-pt1-PgH1569-2</accessId>
      <bill congress="119" context="HEADERLINE" number="22" type="HR"/>
      <congMember authorityId="1" bioGuideId="S001213" chamber="H" congress="119" party="R" role="SPEAKING" state="WI">
        <name type="parsed">Mr. STEIL</name><name type="authority-fnf">Bryan Steil</name><name type="authority-lnf">Steil, Bryan</name>
      </congMember>
      <congMember authorityId="2" bioGuideId="M001206" chamber="H" congress="119" party="D" role="SPEAKING" state="NY">
        <name type="parsed">Mr. MORELLE</name><name type="authority-fnf">Joseph D. Morelle</name><name type="authority-lnf">Morelle, Joseph D.</name>
      </congMember>
      <congMember authorityId="3" bioGuideId="L000597" chamber="H" congress="119" party="R" role="SPEAKING" state="FL">
        <name type="parsed">Ms. LEE of Florida</name><name type="authority-fnf">Laurel M. Lee</name><name type="authority-lnf">Lee, Laurel M.</name>
      </congMember>
      <congMember authorityId="4" bioGuideId="M001177" chamber="H" congress="119" party="R" role="SPEAKING" state="CA">
        <name type="parsed">Mr. McCLINTOCK</name><name type="authority-fnf">Tom McClintock</name><name type="authority-lnf">McClintock, Tom</name>
      </congMember>
    </extension>
    <extension><congMember bioGuideId="X000001" party="R" role="VOTED YES"><name type="parsed">Mr. X</name></congMember></extension>
  </relatedItem>
</mods>`;

const HTML = `<html><body><pre>
Congressional Record, Volume 171 Issue 61 (Thursday, April 10, 2025)
[Pages H1569-H1579]
From the Congressional Record Online through the Government Publishing Office [www.gpo.gov]


                  SAFEGUARD AMERICAN VOTER ELIGIBILITY ACT

  Mr. STEIL. Mr. Speaker, pursuant to House Resolution 294, I call up
the bill (H.R. 22) to amend the National Voter Registration Act of 1993,
and ask for its immediate consideration.
  The SPEAKER pro tempore. The bill shall be debatable for 1 hour. The
gentleman from Wisconsin (Mr. Steil) and the gentleman from New York
(Mr. Morelle) each will control 30 minutes.
  The Chair recognizes the gentleman from Wisconsin.


                             General Leave

  Mr. STEIL. Mr. Speaker, I ask unanimous consent that all Members may
have 5 legislative days to revise and extend their remarks.
  Mr. McCLINTOCK. Mr. Speaker, ${words(120, "early")}.
  Mr. STEIL. Mr. Speaker, I yield myself such time as I may consume.
  Mr. Speaker, ${words(150, "support")}.

[[Page H1572]]

  Mr. MORELLE. Mr. Speaker, I yield myself such time as I may consume.
  Mr. Speaker, ${words(140, "oppose")}.
  {time}  0930
  ${words(20, "more")}.
  Ms. LEE of Florida. Mr. Speaker, ${words(130, "lee")}.
</pre></body></html>`;

test("parseMods: granules, bills, SPEAKING members; split <extension> elements are merged", () => {
  const [g] = parseMods(MODS);
  assert.equal(g.id, "CREC-2025-04-10-pt1-PgH1569-2");
  assert.equal(g.granuleClass, "HOUSE");
  assert.equal(g.startPage, "H1569");
  assert.deepEqual(g.bills, [{ congress: 119, type: "hr", number: 22, context: "HEADERLINE" }]);
  assert.equal(g.speakers.length, 4);
  assert.deepEqual(g.speakers[0], { printed: "Mr. STEIL", bioguide: "S001213", party: "R", state: "WI", chamber: "H", name: "Bryan Steil", lastName: "Steil" });
  assert.equal(g.hasVotes, true);
});

test("blocks and turns: wrapped lines join, pages tracked, names as printed (Mc, 'of Florida') start turns", () => {
  const [g] = parseMods(MODS);
  const bl = blocks(htmlToText(HTML), g.startPage);
  assert.ok(bl.some((b) => b.kind === "heading" && b.text === "General Leave"));
  assert.ok(!bl.some((b) => /Congressional Record, Volume|From the Congressional Record Online/.test(b.text)));
  const ts = turns(bl, g.speakers);
  assert.deepEqual(ts.map((t) => t.label), ["Mr. STEIL", "The SPEAKER pro tempore", "Mr. STEIL", "Mr. McCLINTOCK", "Mr. STEIL", "Mr. MORELLE", "Ms. LEE of Florida"]);
  const morelle = ts.find((t) => t.label === "Mr. MORELLE");
  assert.equal(morelle.page, "H1572");
  assert.equal(morelle.speaker.bioguide, "M001206");
  assert.match(turnText(morelle), /^Mr\. Speaker, I yield myself/);
  assert.doesNotMatch(turnText(morelle), /\{time\}/);
  assert.match(turnText(ts[0]), /bill \(H\.R\. 22\) to amend/);   // wrapped lines joined
  assert.ok(ts[1].officer);
});

test("a member-like name missing from the MODS still ends the turn before it, and is never selected", () => {
  const bl = blocks("  Mr. STEIL. Mr. Speaker, " + words(150) + ".\n  Mr. DOE. Mr. Speaker, " + words(150) + ".\n");
  const ts = turns(bl, [{ printed: "Mr. STEIL", bioguide: "S001213", party: "R" }]);
  assert.equal(ts.length, 2);
  assert.equal(ts[1].label, "Mr. DOE");
  assert.equal(ts[1].speaker, null);
  assert.equal(isStatement(ts[1]), false);
});

test("substantive words leave out address, yielding, consent requests, and abbreviation-split fragments", () => {
  assert.equal(substantiveWords("Mr. Speaker, I yield myself such time as I may consume."), 0);
  assert.equal(substantiveWords("Mr. President, I ask unanimous consent that all time on H.J. Res. 61 be expired at 11:30 a.m. on Tuesday, May 6, and the joint resolution be read a third time."), 0);
  assert.equal(substantiveWords("Mr. Speaker, I yield myself 5 minutes.\n\nMr. Speaker, the bill does three things."), 5);
  assert.equal(substantiveWords(`The following Senators are necessarily absent: ${words(50)}. The result was announced--yeas 52, nays 47, as follows: ${words(100)}`), 0);
  assert.deepEqual(sentences("See S.J. Res. 13 now. It passed."), ["See S.J. Res. 13 now.", "It passed."]);
});

test("controllers: the chair's first 'each will control' sentence, matched to MODS speakers", () => {
  const [g] = parseMods(MODS);
  const text = htmlToText(HTML);
  const c = controllers(text);
  assert.deepEqual(c, [
    { stateName: "Wisconsin", honorific: "Mr", surname: "Steil" },
    { stateName: "New York", honorific: "Mr", surname: "Morelle" },
  ]);
  assert.equal(matchController(c[0], g.speakers)?.bioguide, "S001213");
  // Two members share a surname: the state decides.
  const twins = [{ printed: "Mr. SCOTT of Virginia", bioguide: "V", state: "VA" }, { printed: "Mr. SCOTT of Georgia", bioguide: "G", state: "GA" }];
  assert.equal(matchController({ surname: "Scott", stateName: "Georgia" }, twins, { VA: "Virginia", GA: "Georgia" })?.bioguide, "G");
});

const T = (party, bioguide, n, extra = {}) => ({ label: `Mr. ${bioguide}`, speaker: { bioguide, party }, officer: false, paras: [`Mr. Speaker, ${words(n)}.`], ...extra });
const item = (turn, o = {}) => ({ turn, onMeasure: true, controller: false, ...o });

test("House rule: each party's floor manager's first statement, even when another member spoke first", () => {
  const [g] = parseMods(MODS);
  const ts = turns(blocks(htmlToText(HTML), g.startPage), g.speakers);
  const managers = new Set(["S001213", "M001206"]);
  const items = ts.map((t) => item(t, { controller: managers.has(t.speaker?.bioguide) }));
  const pick = selectStatements(items, ["D", "R"]);
  assert.equal(pick.R.how, "manager");
  assert.equal(pick.R.item.turn.speaker.bioguide, "S001213");          // not McClintock, who spoke first
  assert.match(turnText(pick.R.item.turn), /support/);                 // the manager's statement, not the consent request
  assert.equal(pick.D.item.turn.speaker.bioguide, "M001206");
});

test("the same rule for every party: the first statement when a party has no manager; a missing party is null", () => {
  const items = [item(T("R", "R1", 50)), item(T("R", "R2", 150)), item(T("D", "D1", 99)), item(T("I", "I1", 200)), item(T("D", "D2", MIN_WORDS + 5))];
  const pick = selectStatements(items, ["D", "I", "R"]);
  assert.equal(pick.R.item.turn.speaker.bioguide, "R2");
  assert.equal(pick.D.item.turn.speaker.bioguide, "D2");
  assert.equal(pick.I.item.turn.speaker.bioguide, "I1");
  assert.equal(pick.R.how, "first");
  assert.equal(selectStatements(items, ["D", "L", "R"]).L, null);
  // Swapping party labels swaps the picks exactly: nothing in the rule depends on which party.
  const swapped = items.map((x) => ({ ...x, turn: { ...x.turn, speaker: { ...x.turn.speaker, party: { D: "R", R: "D" }[x.turn.speaker.party] ?? x.turn.speaker.party } } }));
  const p2 = selectStatements(swapped, ["D", "R"]);
  assert.equal(p2.D.item.turn.speaker.bioguide, "R2");
  assert.equal(p2.R.item.turn.speaker.bioguide, "D2");
});

test("Senate: off-measure sections and presiding officers are never picked", () => {
  const items = [
    item(T("R", "R1", 400), { onMeasure: false }),
    item({ label: "The PRESIDING OFFICER", speaker: null, officer: true, paras: [words(300)] }),
    item(T("R", "R2", 120)),
  ];
  assert.equal(selectStatements(items, ["R"]).R.item.turn.speaker.bioguide, "R2");
});

test("what counts as about the measure: citation, title, or a run of title words in a heading", () => {
  const bill = { bill_type: "hr", number: 4, title: "Rescissions Act of 2025", short_title: "Rescissions Act of 2025" };
  assert.ok(headingNamesMeasure("H.R. 4", bill));
  assert.ok(headingNamesMeasure("RESCISSIONS ACT OF 2025--Motion to Proceed", bill));
  assert.ok(headingNamesMeasure("Rescissions", bill));
  assert.ok(!headingNamesMeasure("Economy", bill));
  assert.ok(!headingNamesMeasure("H.R. 44", bill));
  assert.ok(openingNamesMeasure("Mr. President, I rise to oppose H.R. 4 today.", bill));
  assert.ok(!openingNamesMeasure(`Mr. President, ${words(150)} H.R. 4`, bill));     // past the opening
  assert.ok(citeRe("sjres", 13).test("vote no on S.J. Res. 13."));
  assert.ok(!citeRe("s", 5).test("U.S. 5 percent"));
  assert.ok(!citeRe("s", 5).test("S. 52"));
});

test("passage questions, roll-call markers and non-debate articles", () => {
  assert.ok(isPassageQuestion("house", "On Passage"));
  assert.ok(isPassageQuestion("house", "On Motion to Suspend the Rules and Pass, as Amended"));
  assert.ok(isPassageQuestion("house", "On Motion to Concur in the Senate Amendment"));
  assert.ok(!isPassageQuestion("house", "On Motion to Recommit"));
  assert.ok(isPassageQuestion("senate", "On Passage of the Bill S. 5"));
  assert.ok(isPassageQuestion("senate", "On the Joint Resolution S.J.Res. 13"));
  assert.ok(!isPassageQuestion("senate", "On Cloture on the Motion to Proceed H.R. 5371"));
  assert.ok(rollMarker("senate", 318).test("[Rollcall Vote No. 318 Leg.]"));
  assert.ok(rollMarker("house", 101).test("[Roll No. 101]"));
  assert.ok(!rollMarker("house", 10).test("[Roll No. 101]"));
  assert.ok(!isDebateTitle("PROVIDING FOR CONSIDERATION OF H.R. 1, ONE BIG BEAUTIFUL BILL ACT"));
  assert.ok(!isDebateTitle("ADDITIONAL COSPONSORS"));
  assert.ok(isDebateTitle("ONE BIG BEAUTIFUL BILL ACT"));
});

const st = (over = {}) => ({ vote_id: "house-119-1-102", party: "D", congress: 119, bill_type: "hr", number: 22, chamber: "house",
  printed_name: "Ms. LEE of Florida", last_name: "Lee", state: "FL", record_date: "2025-04-10", text: "Mr. Speaker, the bill...", ...over });

test("summary prompt: same instructions for everyone, no party, reference forms from chamber and honorific", () => {
  assert.doesNotMatch(SYSTEM + CHECK_SYSTEM, /Republican|Democrat|Independent/);
  const p = userPrompt(st(), { short_title: "SAVE Act" });
  assert.doesNotMatch(p, /\b(D|R)-[A-Z]{2}\b|Democrat|Republican/);
  assert.match(p, /English reference form: Rep\. Lee/);
  assert.match(p, /Spanish reference form: La representante Lee/);
  assert.deepEqual(referenceForms(st({ chamber: "senate", printed_name: "Mr. KING", last_name: "King" })), { en: "Sen. King", es: "El senador King", surname: "King" });
  assert.equal(referenceForms(st({ state: "DC", printed_name: "Ms. NORTON", last_name: "Norton" })).en, "Del. Norton");
});

test("parseReply: attributed opening in both languages and a length near 45-75 words, or nothing", () => {
  const en = `Rep. Lee said the bill would require proof of citizenship to register to vote in federal elections. Lee also said ${words(40, "it")} today.`;
  const es = `La representante Lee dijo que el proyecto exigiría prueba de ciudadanía. Lee también dijo que ${words(20, "eso")}.`;
  assert.ok(parseReply(JSON.stringify({ summary_en: en, summary_es: es }), st()));
  assert.equal(parseReply(JSON.stringify({ summary_en: en.replace("Rep. Lee said", "Lee argued"), summary_es: es }), st()), null);
  assert.equal(parseReply(JSON.stringify({ summary_en: en, summary_es: es.replace("La representante", "El representante") }), st()), null);
  assert.ok(parseReply(JSON.stringify({ summary_en: en, summary_es: es.replace("La representante", "la representante") }), st()));   // capitalized on read
  assert.equal(parseReply(JSON.stringify({ summary_en: "Rep. Lee said yes.", summary_es: es }), st()), null);
});

test("planWork: new, changed (text hash), check, rewrite; held and passed are left alone", () => {
  const a = st({ vote_id: "a", text_hash: "h1" }), b = st({ vote_id: "b", text_hash: "h2" }), c = st({ vote_id: "c", text_hash: "h3" }), d = st({ vote_id: "d", text_hash: "h4" }), e = st({ vote_id: "e", text_hash: "h5" });
  const stored = new Map([
    ["b|D", { source_hash: "old", status: "passed" }],
    ["c|D", { source_hash: "h3", status: "unchecked", attempts: 1 }],
    ["d|D", { source_hash: "h4", status: "flagged", attempts: 1 }],
    ["e|D", { source_hash: "h5", status: "held", attempts: 2 }],
  ]);
  const plan = planWork({ statements: [a, b, c, d, e], stored });
  assert.deepEqual(plan.summarize.map((w) => [w.st.vote_id, w.reason]), [["a", "new"], ["b", "changed"]]);
  assert.deepEqual(plan.check.map((w) => w.st.vote_id), ["c"]);
  assert.deepEqual(plan.rewrite.map((w) => w.st.vote_id), ["d"]);
});

test("the Record's narration (clerk, text of the bill) ends a turn, so bill text is never counted as a statement", () => {
  const text = `  Mr. GARBARINO. Madam Speaker, I move to suspend the rules and pass the bill (H.R. 1608) to require a report.\n  The Clerk read the title of the bill.\n  The text of the bill is as follows:\n\n                                H.R. 1608\n\n       Be it enacted by the Senate and House of Representatives ${words(200, "text")}.\n  The SPEAKER pro tempore. Pursuant to the rule, the gentleman from New York (Mr. Garbarino) and the gentleman from Puerto Rico (Mr. Hernandez) each will control 20 minutes.\n  Mr. GARBARINO. Madam Speaker, I yield myself such time as I may consume. Madam Speaker, ${words(150, "speech")}.\n`;
  const sp = [{ printed: "Mr. GARBARINO", bioguide: "G000597", party: "R" }];
  const ts = turns(blocks(text), sp);
  assert.deepEqual(ts.map((t) => t.label), ["Mr. GARBARINO", "(Record)", "(Record)", "The SPEAKER pro tempore", "Mr. GARBARINO"]);
  const pick = selectStatements(ts.map((t) => item(t, { controller: t.speaker?.bioguide === "G000597" })), ["R"]);
  assert.match(turnText(pick.R.item.turn), /speech/);
});

import { lintSummary, unquoted, summarySentences, LOADED_EN, LOADED_ES } from "../scripts/ingest/floorLint.mjs";
import { combinedCheck } from "../scripts/ingest/floor-summaries.mjs";
import { sidesShown } from "../scripts/ingest/floor-debates.mjs";

const REF = { en: "Sen. Lee", es: "La senadora Lee", surname: "Lee" };
const pad = (n) => words(n, "funding");
const ok = (en1, en2, es1 = "La senadora Lee dijo que el proyecto cambia la ley.", es2 = "Lee también dijo que se debe votar.") =>
  ({ summary_en: `${en1} ${en2}`, summary_es: `${es1} ${es2}` });

test("lint: a well-formed summary passes; sentences split after 'Sen.', 'H.R.' and inside closing quotes", () => {
  const s = ok(`Sen. Lee said H.R. 4 would cancel ${pad(20)}.`, `Lee also said it is "a ${pad(15)}."`);
  assert.deepEqual(lintSummary(s, REF), []);
  assert.equal(summarySentences('Sen. Lee said it is "bad." Lee also said no.').length, 2);
});

test("lint: every sentence starts with the reference form; other reporting verbs are refused in both languages", () => {
  const base = `Sen. Lee said the bill would ${pad(25)}.`;
  assert.match(lintSummary(ok(base, `She also said ${pad(20)}.`), REF).join(), /sentence 2 must begin "Lee also said "/);
  assert.match(lintSummary(ok(base, `Lee also said ${pad(20)} and urged a yes vote.`), REF).join(), /reporting verb "urged"/);
  assert.match(lintSummary(ok(base, `Lee also said ${pad(20)}, calling it a mistake.`), REF).join(), /reporting verb "calling it"/);
  assert.match(lintSummary(ok(base, `Lee also said ${pad(20)}.`, "La senadora Lee dijo que el proyecto cambia la ley.", "Lee también dijo que pidió votar a favor."), REF).join(), /reporting verb "pidió"/);
  assert.match(lintSummary(ok(base, `Lee also said ${pad(20)}.`, "La senadora Lee dijo que sí.", "Lo calificó de error."), REF).join(), /sentence 2 must begin "Lee también dijo que "/);
  // A banned verb inside the speaker's own quoted words is the speaker's, not ours.
  assert.deepEqual(lintSummary(ok(base, `Lee also said "I urge a yes vote" on ${pad(15)}.`), REF), []);
});

test("lint: loaded terms only inside quotation marks — the same for terms either side uses", () => {
  const base = `Sen. Lee said the bill would ${pad(25)}.`;
  const cases = [
    ["illegal aliens", "extranjeros ilegales"],
    ["undocumented immigrants", "inmigrantes indocumentados"],
    ["tax cuts for the rich", "recortes de impuestos para los ricos"],
    ["Medicaid cuts", "recortes a Medicaid"],
    ["fear-mongering", "alarmismo"],
    ["class warfare", "guerra de clases"],
    ["common-sense", "sentido común"],
    ["a radical", "radicales"],
  ];
  for (const [en, es] of cases) {
    const bare = lintSummary(ok(base, `Lee also said it targets ${en} and ${pad(12)}.`, `La senadora Lee dijo que trata de ${es}.`, "Lee también dijo que sí."), REF);
    assert.ok(bare.some((p) => p.startsWith("en:") && p.includes("quotation marks")), `en ${en}`);
    assert.ok(bare.some((p) => p.startsWith("es:") && p.includes("quotation marks")), `es ${es}`);
    const quoted = lintSummary(ok(base, `Lee also said it targets "${en}" and ${pad(12)}.`, `La senadora Lee dijo que trata de "${es}".`, "Lee también dijo que sí."), REF);
    assert.deepEqual(quoted, [], `quoted ${en}`);
  }
  // Plain words that only look like loaded terms pass.
  assert.deepEqual(lintSummary(ok(base, `Lee also said the tax credit for families and the Medicaid program ${pad(10)}.`), REF), []);
  assert.ok(LOADED_EN.length > 15 && LOADED_ES.length > 15);
  assert.equal(unquoted('a "b" c').trim().replace(/\s+/g, " "), "a c");
});

test("lint: English length 40 to 80 words", () => {
  assert.match(lintSummary(ok("Sen. Lee said yes.", "Lee also said no."), REF).join(), /words; must be 40 to 80/);
  assert.match(lintSummary(ok(`Sen. Lee said ${pad(60)}.`, `Lee also said ${pad(30)}.`), REF).join(), /must be 40 to 80/);
});

test("combinedCheck: a model pass with a lint problem fails, and the lint problem is passed on for the rewrite", () => {
  const stLee = st({ chamber: "senate", printed_name: "Ms. LEE", last_name: "Lee" });
  const s = ok(`Sen. Lee said the bill would ${pad(25)}.`, `Lee also said it hurts "workers" and ${pad(10)} and warned of costs.`);
  const r = combinedCheck({ ok: true, problems: [] }, s, stLee);
  assert.equal(r.ok, false);
  assert.match(r.problems.join(), /\[lint\] en: reporting verb "warned"/);
  assert.equal(combinedCheck({ ok: true, problems: [] }, ok(`Sen. Lee said the bill would ${pad(25)}.`, `Lee also said ${pad(20)}.`), stLee).ok, true);
});

test("sides: D and R always; an Independent only when one made a statement", () => {
  assert.deepEqual(sidesShown(["D", "I", "R"], { D: {}, R: null, I: null }), ["D", "R"]);
  assert.deepEqual(sidesShown(["D", "I", "R"], { D: {}, R: {}, I: {} }), ["D", "I", "R"]);
  assert.deepEqual(sidesShown(["D", "R"], {}), ["D", "R"]);
});

test("lint: legal wording from a bill ('admitted to', 'calls for') is not mistaken for a reporting verb", () => {
  const s = ok(`Sen. Lee said the bill covers people arrested for, charged with, or admitted to ${pad(20)}.`, `Lee also said the plan calls for ${pad(15)}.`);
  assert.deepEqual(lintSummary(s, REF), []);
  assert.match(lintSummary(ok(`Sen. Lee said ${pad(25)}.`, `Lee also said he admitted that ${pad(15)}.`), REF).join(), /admitted that/);
  assert.match(lintSummary(ok(`Sen. Lee said ${pad(25)}.`, `Lee also said ${pad(20)}.`, "La senadora Lee dijo que sí.", "Lee también dijo que urge la derrota del proyecto."), REF).join(), /"urge"/);
});

test("lint: Nov 30 additions are quote-only, for every side alike", async () => {
  const { lintSummary } = await import("../scripts/ingest/floorLint.mjs");
  const ref = { en: "Rep. Doe", es: "El representante Doe", surname: "Doe" };
  const es = "El representante Doe dijo que el proyecto cambia el registro de votantes en todos los estados del país. Doe también dijo que las oficinas estatales tendrían acceso gratuito a las bases de datos federales para verificar la ciudadanía.";
  const filler = " The bill would also give States access to federal databases to verify citizenship at no cost, he said, and the changes would apply to Federal elections.";
  for (const phrase of ["the nonpartisan CBO", "$500 billion in Medicare reductions", "Republicans are pushing a bill", "violent criminals", "Democrats oppose it"]) {
    const bad = `Rep. Doe said the bill concerns ${phrase} and changes how voters register in every State.${filler.replace(", he said,", "")}`.replace(" The bill would", " Doe also said the bill would");
    assert.ok(lintSummary({ summary_en: bad, summary_es: es }, ref).length > 0, phrase);
    const ok = bad.replace(phrase, `"${phrase}"`);
    assert.ok(!lintSummary({ summary_en: ok, summary_es: es }, ref).some((p) => p.includes(phrase.split(" ").pop())), `quoted ${phrase}`);
  }
});

test("lint: remarks about the other party are refused, paraphrased or quoted", async () => {
  const { OTHER_SIDE_EN, OTHER_SIDE_ES } = await import("../scripts/ingest/floorLint.mjs");
  for (const t of ["would prevent the other party from defunding", 'a "partisan power grab" by "MAGA, our colleagues"', "Democrats refuse", "Republicans are pushing", "colleagues across the aisle"]) assert.match(t, OTHER_SIDE_EN, t);
  for (const t of ["the majority of Americans", "a two-thirds majority", "Democratic Republic of the Congo", "the Republic"]) assert.doesNotMatch(t, OTHER_SIDE_EN, t);
  for (const t of ["el otro partido se niega", "los republicanos", "los demócratas"]) assert.match(t, OTHER_SIDE_ES, t);
  assert.doesNotMatch("la mayoría de los estadounidenses", OTHER_SIDE_ES);
});

test("statements: a misprinted 'Mr. NAME:' paragraph or unlabeled cloture text is never part of a statement", async () => {
  const { selectStatements: pick } = await import("../scripts/ingest/floorRecord.mjs");
  // The yielding member's turn swallowed Rep. Clyde's remarks (H797, Feb 25, 2025): not a statement.
  const yielding = item({ label: "Mr. ARRINGTON", speaker: { bioguide: "A000375", party: "R" }, officer: false,
    paras: ["Mr. Chair, I yield an additional 15 seconds to the gentleman from Georgia.", `Mr. CLYDE: Mr. Chair, ${words(300)}.`] });
  const later = item(T("R", "R2", 150));
  assert.equal(pick([yielding, later], ["R"]).R.item.turn.speaker.bioguide, "R2");
  // A statement followed by the chair's cloture lines keeps only the speaker's words.
  const st = item({ label: "Mr. THUNE", speaker: { bioguide: "T000250", party: "R" }, officer: false,
    paras: [`Mr. President, ${words(150)}.`, "The cloture motion having been presented under rule XXII, the Chair directs the clerk to read the motion.",
      "The senior assistant bill clerk read as follows:", `We, the undersigned Senators, ${words(50)}.`] });
  const got = pick([st], ["R"]).R.item.turn;
  assert.equal(got.paras.length, 1);
  assert.equal(turnText(got), `Mr. President, ${words(150)}.`);
});

test("the turn cut doesn't fire on ordinary sentences that start with a name and contain a colon", async () => {
  const { ownTurn } = await import("../scripts/ingest/floorRecord.mjs");
  const t = { paras: ["Mr. President, today we vote.", "Mr. Bove's entire career has been built on one thing--one thing: fealty.", "Mr. President: a second point."] };
  assert.equal(ownTurn(t).paras.length, 3);
  assert.equal(ownTurn({ paras: ["I yield.", "Ms. LEE of Florida: Mr. Speaker, words."] }).paras.length, 1);
});
