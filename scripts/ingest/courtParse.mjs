// Reading Supreme Court opinions as the Court publishes them (supremecourt.gov): the opinion list
// rows, the PDF text, the syllabus, the line saying who wrote and who joined each opinion, each
// justice's position, and where each separate opinion begins and ends in the text.
//
// Everything here is read from the Court's own words, by fixed rules that are the same for every
// justice. When a line can't be read completely (a name that isn't a justice who sat, a justice
// left out, a clause the rules don't know), the case is marked for review and the page shows the
// line verbatim without a position table, instead of guessing.

// Justices who can appear in OT2023 and later opinions, with the dates they served. Current
// justices come from public/data/justices.json (the /government list); "former" there keeps anyone
// who leaves, so older cases still read.
export function courtRoster(file) {
  const all = [...(file.justices ?? []), ...(file.former ?? [])];
  return all.map((j) => ({
    key: surnameKey(j.name),
    name: j.name,
    title: j.title,
    seated: j.seated,
    left: j.left ?? null,
    nominated_by: j.nominated_by,
    es_noun: j.es_noun ?? null,
  }));
}
export function surnameKey(name) {
  return String(name).replace(/,?\s+Jr\.?$/, "").trim().split(/\s+/).pop().toLowerCase().replace(/[’']/g, "");
}
export const sittingOn = (roster, date) => roster.filter((j) => j.seated <= date && (!j.left || j.left > date));

// ---------------------------------------------------------------------------------------------
// Opinion list pages: https://www.supremecourt.gov/opinions/slipopinion/{yy}

const decode = (s) => String(s)
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const cellText = (s) => decode(String(s).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// "6/27/25" -> "2025-06-27"
export function listDate(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(String(s).trim());
  if (!m) return null;
  return `20${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

// Rows of one term's list: number (R-), decided date, docket, case name, the author's initials as
// listed ("PC" for per curiam), citation, PDF link, and the one-sentence summary the Court's site
// shows for the case (the link's title), all verbatim.
export function parseOpinionList(html, pageUrl) {
  const rows = [];
  for (const tr of String(html).match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) ?? []) {
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (cells.length < 6) continue;
    const a = /<a\s[^>]*href=(["'])([^"']+\.pdf)\1[^>]*>/i.exec(cells[3]);
    if (!a) continue;
    const title = /\stitle=(?:"([^"]*)"|'([^']*)')/i.exec(a[0]);
    const decided = listDate(cellText(cells[1]));
    const docket = cellText(cells[2]).replace(/[–—]/g, "-");
    if (!decided || !/^\d+[-A]\w*$/i.test(docket)) continue;
    rows.push({
      list_number: Number(cellText(cells[0])) || null,
      decided,
      docket,
      case_name: cellText(cells[3]),
      author_initials: cellText(cells[4]),
      citation: cellText(cells[5]) || null,
      pdf_url: new URL(a[2], pageUrl).href,
      list_summary: title ? decode(title[1] ?? title[2]).replace(/\s+/g, " ").trim() || null : null,
    });
  }
  return rows;
}

// October Term of a list page: "23" -> 2023.
export const termYear = (yy) => 2000 + Number(yy);

// ---------------------------------------------------------------------------------------------
// PDF text

// Text as court_pdftext.py reads it (ligatures fixed there). The watermark on page proofs and the
// running heads are removed; nothing else changes.
export function cleanText(raw) {
  return String(raw)
    .replace(/\r/g, "")
    .replace(/\f/g, "\n")
    .replace(/Page\s+Proof\s+Pending\s+Publication/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\u00ad/g, "-")
    .split("\n").filter((l) => !isRunningHead(l)).join("\n");
}
// Page furniture: running heads ("Cite as: 603 U. S. 799 (2024)", "804 CORNER POST, INC. v. BOARD
// OF GOVERNORS", "Opinion of the Court", "KAGAN, J., dissenting") and bare page numbers. A heading
// that starts an opinion ends with a period and is kept.
export function isRunningHead(line) {
  const l = String(line).replace(/\s+/g, " ").trim();
  if (!l) return false;
  return /^Cite as: \d+ U\. ?S\. [\d_ ]+\(\d{4}\)(?: \d+)?$/.test(l)
    || /^\d{1,4}$/.test(l)
    || /^(?:\d{1,4} )?OCTOBER TERM, \d{4}(?: \d{1,4})?$/.test(l)
    || /^\d{1,4} [A-Z0-9][A-Z0-9 .,'’&()-]*\bv\. [A-Z0-9 .,'’&()-]+$/.test(l)
    || /^[A-Z0-9][A-Z0-9 .,'’&()-]*\bv\. [A-Z0-9 .,'’&()-]+ \d{1,4}$/.test(l)
    || /^(?:Opinion of the Court|Per Curiam|Syllabus|Opinion of [A-Z][A-Za-z]+, (?:C\. )?J\.)$/i.test(l)
    || /^(?:[A-Z][A-Za-z'’-]+, (?:C\. )?J\., )(?:concurring|dissenting)[a-z ,]*$/i.test(l);
}

// ---------------------------------------------------------------------------------------------
// The opinion line ("ROBERTS, C. J., delivered the opinion of the Court, in which ... joined.")

const ROMAN = /^(?:[IVXL]+|[A-Z])$/;
const STOP = new Set(["C", "J", "JJ", "Part", "Parts", "No", "Nos", "The", "Court", "Justice", "Justices", "Chief", "Page", "Proof", "Pending", "Publication"]);

// Protect the abbreviations that contain periods so the line can be cut into sentences.
const protect = (s) => s
  .replace(/\bC\.\s*J\./g, "C· J·").replace(/\bJJ\./g, "JJ·").replace(/\bJ\./g, "J·")
  .replace(/\bpp?\.\s/g, (m) => m.replace(".", "·")).replace(/\bNos?\.\s/g, (m) => m.replace(".", "·"))
  .replace(/\bn\.\s(?=\d)/g, "n· ").replace(/\bU\.\s*S\./g, "U· S·");
const unprotect = (s) => s.replace(/·/g, ".");

// Upper-case surnames (slip opinions print "ROBERTS, C. J.") to title case, so both printings
// read the same.
const titleCaseNames = (s) => s.replace(/\b([A-Z])([A-Z'’-]{2,})\b/g, (m, a, b) => (m === "JJ" || /^[IVXLC]+$/.test(m) ? m : a + b.toLowerCase()));

// The paragraph naming who wrote and joined: from the first "<Name>, J., delivered|announced"
// sentence through the last sentence that names justices' writings. Text before (the syllabus)
// and after (counsel) is left out. Returns the line as printed (whitespace collapsed, line-end
// hyphens joined), or null.
export function findOpinionLine(text) {
  const flat = String(text).replace(/([a-z])-\s*\n\s*([a-z])/g, "$1$2").replace(/\s+/g, " ");
  const start = /(?:^|[.;] )((?:[A-Z][A-Za-z'’-]+,? (?:and )?)?[A-Z][A-Za-z'’-]+, (?:C\. J\.|J\.|JJ\.),? (?:announced|delivered))/.exec(flat);
  if (!start) return null;
  const from = start.index + start[0].indexOf(start[1]);
  const rest = protect(flat.slice(from));
  const sentences = rest.split(/(?<=\.)\s+(?=[A-Z])/);
  const keep = [];
  for (const s of sentences) {
    const t = titleCaseNames(s);
    if (keep.length === 0 || isWritingSentence(t)) keep.push(s);
    else break;
  }
  return unprotect(keep.join(" ")).trim();
}
function isWritingSentence(s) {
  return /^[A-Z][A-Za-z'’-]+(?:, C· J·)?[,\s]/.test(s)
    && /\b(?:filed|joined|took no part|delivered|announced|would|dissents?|concurs?)\b/.test(s)
    && !/\bargued\b/.test(s);
}

// "<names> joined <limit>" clauses in one sentence, in order. A boundary between one clause's
// limit and the next clause's names is a comma or semicolon (and "and") followed only by names.
const NAMES_ONLY = /^(?:[A-Z][A-Za-z'’-]+(?:, (?:C· J·|JJ·|J·))?,?\s*(?:and\s+)?)+$/;
export function joinedClauses(s) {
  const parts = s.split(/\bjoined\b/);
  const out = [];
  let names = parts[0];
  for (let i = 1; i < parts.length; i++) {
    const seg = parts[i];
    let limit = seg, next = "";
    if (i < parts.length - 1) {
      // The last boundary in seg after which only names follow.
      const cuts = [...seg.matchAll(/[,;]\s*(?:and\s+)?|\s+and\s+/g)];
      let found = false;
      for (const c of cuts) {
        const after = seg.slice(c.index + c[0].length).trim();
        if (after && NAMES_ONLY.test(after)) { limit = seg.slice(0, c.index); next = after; found = true; break; }
      }
      if (!found) { out.push({ problem: seg }); continue; }
    }
    out.push({ names: names.replace(/^[\s,;]*(?:and\s+)?/, ""), limit });
    names = next;
  }
  return out;
}

// Names (surname keys) in a span of the line, validated against the roster.
function namesIn(span, known) {
  const out = [];
  for (const m of span.matchAll(/\b([A-Z][A-Za-z'’-]+)\b/g)) {
    const w = m[1];
    if (STOP.has(w) || ROMAN.test(w)) continue;
    const k = w.toLowerCase().replace(/[’']/g, "");
    if (!known.has(k)) return { names: out, unknown: w };
    out.push(k);
  }
  return { names: out, unknown: null };
}

// The kind of a separate opinion, from the words that describe it.
export function opinionKind(desc) {
  const d = desc.toLowerCase().replace(/\s+/g, " ");
  const dissentPart = /dissenting in part|dissent(?:ing)? in part/.test(d);
  const concur = /concurring/.test(d);
  if (/dissenting/.test(d) && !dissentPart && !concur) return "dissent";
  if (dissentPart) return "concur_dissent_in_part";
  if (/concurring in (?:the )?judgment/.test(d) && !/concurring in part and concurring in (?:the )?judgment/.test(d)) return "concur_judgment";
  if (/concurring in part and concurring in (?:the )?judgment/.test(d)) return "concur_part_judgment";
  if (/concurring in part/.test(d)) return "concur_part";
  if (concur) return "concurrence";
  if (/statement|respecting/.test(d)) return "statement";
  return null;
}

// The line, read: the Court's opinion (authors, joiners with any limit, e.g. "as to Parts I and
// II"), each separate opinion (kind as printed, authors, joiners with limits), and who took no
// part. problems lists anything not read; a case with problems is held for review.
export function parseOpinionLine(line, roster) {
  const known = new Set(roster.map((j) => j.key));
  const problems = [];
  const court = { authors: [], joins: [], unanimous: false, per_curiam: false, description: null };
  const writings = [];
  const noPart = [];
  const noted = [];
  const text = titleCaseNames(protect(String(line)));
  const sentences = text.split(/(?<=\.)\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  const take = (span, where) => {
    const r = namesIn(span, known);
    if (r.unknown) problems.push(`unknown name "${r.unknown}" in ${where}`);
    return r.names;
  };
  // "in which A and B, JJ., joined[ limit]" groups; limit runs to the next group or the end.
  const joinGroups = (s, where) => {
    const out = [];
    const re = /(?:in )?which ([^]*?)\bjoined\b([^]*?)(?=,? (?:and )?in which|, and an opinion|, post,|$)/g;
    for (const m of s.matchAll(re)) {
      const names = take(m[1], where);
      const limit = unprotect(m[2]).replace(/^[\s,]+|[\s,.]+$/g, "") || null;
      for (const k of names) out.push({ justice: k, limit: limit === "in full" ? null : limit });
    }
    return out;
  };
  let lead = null;
  for (const raw of sentences) {
    const s = raw.replace(/\.$/, "");
    let m;
    if ((m = /^([^]*?), (?:C· J·|J·|JJ·),? (announced the judgment of the Court and delivered|announced the judgment of the Court and filed|delivered|announced the judgment of the Court)\b([^]*)$/.exec(s)) && !lead) {
      lead = s;
      court.authors = take(m[1], "the Court's opinion");
      const rest = m[3];
      court.description = unprotect(`${m[2]}${rest.split(/,? in which/)[0]}`).trim();
      if (/for a unanimous Court/.test(rest)) court.unanimous = true;
      // "in which all other Members joined, except Alito, J., who took no part ..."
      if (/in which all other Members joined/.test(rest)) {
        court.allOthers = true;
        const ex = /except ([^]*?), who took no part in ([^]*)$/.exec(rest);
        if (ex) for (const k of take(ex[1], "took no part")) noPart.push({ justice: k, detail: unprotect(`took no part in ${ex[2]}`) });
        continue;
      }
      court.joins.push(...joinGroups(rest, "the Court's opinion"));
      continue;
    }
    if ((m = /^([^]*?), (?:C· J·|J·|JJ·),? took no part in ([^]*)$/.exec(s))) {
      for (const k of take(m[1], "took no part")) noPart.push({ justice: k, detail: unprotect(`took no part in ${m[2]}`) });
      continue;
    }
    // "Roberts, C. J., and Thomas and Kavanaugh, JJ., joined that opinion in full, and Gorsuch and
    // Barrett, JJ., joined except for Part III–A." / "...; Roberts, C. J., and Kavanaugh, J., joined
    // all but Part III; and Barrett, J., joined Parts I, II–A, and II–B."
    if (/\bjoined\b/.test(s) && !/\bfiled\b/.test(s) && lead) {
      for (const g of joinedClauses(s)) {
        if (g.problem) { problems.push(`unread clause: ${unprotect(g.problem)}`); continue; }
        let limit = unprotect(g.limit).replace(/^\s*that opinion\s*/, "").replace(/^[\s,;]+|[\s,;.]+$/g, "") || null;
        if (limit === "in full") limit = null;
        for (const k of take(g.names, "joined")) court.joins.push({ justice: k, limit });
      }
      continue;
    }
    if ((m = /^([^]*?)\bfiled (an? |)([^]*)$/.exec(s))) {
      // Authors, each possibly followed by ", post, p. N".
      const who = m[1].replace(/,?\s*post,? (?:p·|at) [\d–-]+/g, "");
      const authors = take(who, "filed");
      const desc = m[3];
      const plural = /^(?:concurring|dissenting) opinions\b|^opinions\b/.test(desc) || /\beach\s*$/.test(who);
      const descMain = desc.split(/,? (?:in )?which /)[0].replace(/,?\s*post,? (?:p·|at) [\d–-]+/g, "").trim();
      const kind = opinionKind(descMain);
      if (!kind) { problems.push(`unknown opinion kind: ${unprotect(descMain)}`); continue; }
      const joins = joinGroups(desc.replace(/,?\s*post,? (?:p·|at) [\d–-]+/g, ""), "a separate opinion");
      if (plural) for (const a of authors) writings.push({ kind, description: unprotect(descMain).replace(/opinions/, "opinion"), authors: [a], joins: [] });
      else writings.push({ kind, description: unprotect(descMain), authors, joins });
      if (!authors.length) problems.push(`no author read in: ${unprotect(s)}`);
      continue;
    }
    if ((m = /^([^]*?)\b(would [^]*|dissents?|concurs? in the judgment)$/.exec(s))) {
      for (const k of take(m[1], "noted")) noted.push({ justice: k, text: unprotect(m[2]) });
      continue;
    }
    problems.push(`unread sentence: ${unprotect(raw)}`);
  }
  if (!lead) problems.push("no sentence naming the Court's opinion");
  return { court, writings, noPart, noted, problems };
}

// ---------------------------------------------------------------------------------------------
// Positions: one per justice who sat, from the parsed line. Same rules for every justice.
//
//   majority                 wrote or joined the Court's opinion (in full or in part), nothing more
//   concurring               joined the Court's opinion and wrote or joined a concurrence
//   concurring_in_judgment   agreed with the judgment without joining the Court's opinion
//   concurring_dissenting    wrote or joined an opinion dissenting in part
//   dissenting               wrote or joined a dissent (or a noted dissent), and joined no part of
//                            the Court's opinion
//   no_part                  took no part
export const POSITIONS = ["majority", "concurring", "concurring_in_judgment", "concurring_dissenting", "dissenting", "no_part"];
export const MAJORITY_SIDE = new Set(["majority", "concurring", "concurring_in_judgment"]);

export function positions(parsed, sitting, { perCuriam = false } = {}) {
  const { court, writings, noPart, noted } = parsed;
  const problems = [...parsed.problems];
  const keys = sitting.map((j) => j.key);
  const joinedCourt = new Map();
  for (const a of court.authors) joinedCourt.set(a, { role: "author", limit: null });
  for (const j of court.joins) if (!joinedCourt.has(j.justice)) joinedCourt.set(j.justice, { role: "joined", limit: j.limit });
  const writ = new Map(keys.map((k) => [k, []]));
  for (const w of writings) {
    for (const a of w.authors) writ.get(a)?.push({ kind: w.kind, role: "wrote", limit: null });
    for (const j of w.joins) writ.get(j.justice)?.push({ kind: w.kind, role: "joined", limit: j.limit });
  }
  const out = [];
  for (const k of keys) {
    const np = noPart.find((n) => n.justice === k);
    const ws = writ.get(k) ?? [];
    const nd = noted.filter((n) => n.justice === k);
    let jc = joinedCourt.get(k);
    if (!jc && court.allOthers && !np) jc = { role: "joined", limit: null };
    if (!jc && (court.unanimous || perCuriam)) {
      // Everyone who sat joined a unanimous opinion; a per curiam is joined by every justice who
      // sat and didn't write or join a dissent or concur only in the judgment.
      const apart = ws.some((w) => ["dissent", "concur_judgment", "concur_dissent_in_part"].includes(w.kind)) || nd.length > 0;
      if (court.unanimous || !apart) jc = { role: "joined", limit: null };
    }
    let position;
    if (np && !jc && !ws.length) position = "no_part";
    else if (ws.some((w) => w.kind === "concur_dissent_in_part")) position = "concurring_dissenting";
    else if (ws.some((w) => w.kind === "dissent") || nd.some((n) => /dissent|would (?:grant|deny|reverse|affirm|vacate|dismiss)/.test(n.text))) {
      position = jc ? "concurring_dissenting" : "dissenting";
    } else if (!jc && ws.some((w) => ["concur_judgment", "concur_part_judgment"].includes(w.kind))) position = "concurring_in_judgment";
    else if (jc && ws.some((w) => w.kind.startsWith("concur"))) position = "concurring";
    else if (jc) position = "majority";
    else if (ws.some((w) => w.kind === "statement")) position = null;
    else position = null;
    if (!position) { problems.push(`no position read for ${k}`); continue; }
    const details = [];
    if (jc?.role === "author") details.push("wrote the Court's opinion");
    else if (jc?.limit) details.push(`joined the Court's opinion ${jc.limit}`);
    if (np && position !== "no_part") details.push(np.detail);
    out.push({
      justice: k,
      position,
      wrote_court_opinion: jc?.role === "author",
      joined_court_opinion: !!jc,
      detail: details.join("; ") || null,
    });
  }
  // Every name in the line must be a justice who sat.
  const sat = new Set(keys);
  const mentioned = [...court.authors, ...court.joins.map((j) => j.justice), ...writings.flatMap((w) => [...w.authors, ...w.joins.map((j) => j.justice)]), ...noPart.map((n) => n.justice), ...noted.map((n) => n.justice)];
  for (const k of new Set(mentioned)) if (!sat.has(k)) problems.push(`${k} is named but did not sit on the decision date`);
  return { positions: out, problems };
}

// "6–3", with justices who dissented in part counted on their own: { majority, dissent, partial, label }
export function voteSplit(pos) {
  const maj = pos.filter((p) => MAJORITY_SIDE.has(p.position)).length;
  const dis = pos.filter((p) => p.position === "dissenting").length;
  const part = pos.filter((p) => p.position === "concurring_dissenting").length;
  // A partial dissent is counted with the dissent in the label (the judgment was not wholly theirs),
  // and shown separately beside it.
  return { majority: maj, dissent: dis, partial: part, label: `${maj}–${dis + part}` };
}

// ---------------------------------------------------------------------------------------------
// Header facts from the syllabus (or, for an opinion without one, from the caption).

export function caseFacts(text) {
  const t = String(text).replace(/\s+/g, " ");
  const argued = /\bArgued ([A-Z][a-z]+ \d{1,2}, \d{4})(?:[^—–-]*?)?[—–-]+\s*Decided ([A-Z][a-z]+ \d{1,2}, \d{4})/.exec(t);
  const decided = /\bDecided ([A-Z][a-z]+ \d{1,2}, \d{4})/.exec(t) ?? /\[([A-Z][a-z]+ \d{1,2}, \d{4})\]/.exec(t);
  // "on writ of certiorari to the united states court of appeals for the fifth circuit"
  const lower = /\b(?:on (?:writ of certiorari|petition for writ of certiorari|certiorari before judgment|appeal|application for stay|application to vacate stay|application|bill of complaint|certificate)[^]*?)(?= No\.| Nos\.| \[| Argued| Decided)/i.exec(t);
  return {
    argued: argued ? isoDate(argued[1]) : null,
    decided_text: decided ? isoDate(decided[1]) : null,
    proceeding: lower ? lower[0].trim() : null,
  };
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function isoDate(s) {
  const m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(String(s).trim());
  if (!m) return null;
  const mo = MONTHS.indexOf(m[1]) + 1;
  return mo ? `${m[3]}-${String(mo).padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
}

// The syllabus: from the case caption's "Syllabus" through the opinion line. Its first lines are
// the Reporter's note that it is not part of the opinion (slip opinions print that note). Returns
// the text with page furniture (running heads, page numbers) removed, or null.
export function extractSyllabus(text, line) {
  const t = String(text).replace(/\f/g, "\n");
  const at = t.search(/(^|\n)[ \t]*Syllabus[ \t]*\n/);
  if (at < 0) return null;
  let end = line ? flatIndexOf(t, line.slice(0, 80)) : -1;
  if (end < 0 && !line) {
    const pc = t.search(/\n\s*(?:PER CURIAM|Per Curiam)\.\s*\n/);
    end = pc > at ? pc : -1;
    // A per curiam's syllabus is followed by the list of counsel, then "Per Curiam."
    const counsel = t.slice(at, end > at ? end : undefined).search(/\n[^\n]*\b(?:argued the cause|on the briefs? (?:was|were)|filed a brief)\b/);
    if (counsel > 0) end = at + counsel;
  }
  if (end <= at) return null;
  const lines = t.slice(at, end).split("\n").map((l) => l.trim()).filter((l) => l && !isFurniture(l) && !isRunningHead(l));
  const body = joinWrapped(lines).trim();
  return line ? `${body}\n\n${line}` : body;
}
function flatIndexOf(t, needle) {
  // Find needle in t allowing any whitespace (and line-end hyphens) between words.
  const words = needle.replace(/\s+/g, " ").trim().split(" ").slice(0, 8).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(words.join("[\\s-]+"), "i");
  const m = re.exec(t);
  return m ? m.index : -1;
}
const isFurniture = (l) => /^(?:Cite as: .*|\d{1,4} [A-Z0-9 .,'’&-]+(?: v\. [A-Z0-9 .,'’&-]+)?|[A-Z0-9 .,'’&-]+ v\. [A-Z0-9 .,'’&-]+ \d{1,4}|OCTOBER TERM, \d{4}(?: \d{1,4})?|\d{1,4} OCTOBER TERM, \d{4}|Syllabus|\d{1,4}|NOTE: Where it is feasible.*|_+|SUPREME COURT OF THE UNITED STATES)$/.test(l);
function joinWrapped(lines) {
  let out = "";
  for (const l of lines) {
    if (!out) { out = l; continue; }
    if (/[a-z]-$/.test(out) && /^[a-z]/.test(l)) out = out.slice(0, -1) + l;
    else if (/^(?:Held|\([a-z0-9]+\)|\d+\.)\b/.test(l) || /[.:]$/.test(out) && /^[A-Z(]/.test(l) && /^(?:Held:|\(|[A-Z][a-z]+,? [A-Z]\.|[A-Z][a-z]+, (?:C\. )?J\.)/.test(l)) out += "\n\n" + l;
    else out += " " + l;
  }
  return out;
}

// The disposition as the syllabus states it, the last sentence before the opinion line:
// "95 F. 4th 136, reversed and remanded." -> "reversed and remanded"
export function disposition(syllabus, line) {
  const body = line ? String(syllabus).replace(line, "") : String(syllabus);
  const flat = body.replace(/\s+/g, " ").trim();
  const last = lastSentence(flat);
  if (!/\b(?:affirm|revers|vacat|remand|dismiss|grant|denied|deny|so ordered)/i.test(last)) return null;
  // Leading citations of the judgment below: "55 F. 4th 634, " / "No. 22–277, 34 F. 4th 1196; No. 22–555, 49 F. 4th 439, "
  const d = last.replace(/^(?:(?:and )?(?:No\. [\d–-]+[A-Z]*, )?\d+ [A-Za-z0-9. ]+? \d+(?:, \d+)?(?: \([^)]*\))?[;,] ?)+/, "").replace(/\.$/, "").trim();
  return d && d.length <= 120 ? d : null;
}
// The last sentence of a text, not cutting at abbreviations ("F. 4th", "U. S.", "Supp.", "App.").
const ABBR = /(?:\b[A-Z]|\b(?:Supp|App|Cir|No|Nos|Pp|Ct|Cal|Fed|Reg|Stat|ch|cl|Art|art|Inc|Co|Corp|Ltd|Jr|St|v|vs|id|Id|n|nn|al|ed|eds|Cl|Crim|Civ|Proc|Ann|Rev|Dept|Govt))\.$/;
function lastSentence(flat) {
  const parts = flat.split(/(?<=\.)\s+(?=[A-Z0-9])/);
  let out = parts.pop() ?? "";
  while (parts.length && ABBR.test(parts[parts.length - 1])) out = `${parts.pop()} ${out}`;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Constitution parts a syllabus names: amendments by ordinal name, and articles cited with a
// section ("Art. I, § 8"). Anchors match /constitution (amend14, art1-s8).
const ORD = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth", "Thirteenth", "Fourteenth", "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth", "Twentieth", "Twenty-first", "Twenty-second", "Twenty-third", "Twenty-fourth", "Twenty-fifth", "Twenty-sixth", "Twenty-seventh"];
const ROM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };
export function constitutionRefs(text) {
  const t = String(text).replace(/\s+/g, " ");
  const refs = new Set();
  ORD.forEach((o, i) => {
    if (new RegExp(`\\b${o.replace("-", "[-–]")} Amendment`, "i").test(t)) refs.add(`amend${i + 1}`);
  });
  for (const m of t.matchAll(/\bArt(?:icle|\.)\s+(I{1,3}|IV|V|VI|VII),\s*§\s*(\d+)/g)) {
    const a = ROM[m[1]];
    if (a >= 1 && a <= 4) refs.add(`art${a}-s${m[2]}`);
    else if (a) refs.add(`art${a}`);
  }
  return [...refs].sort();
}

// ---------------------------------------------------------------------------------------------
// The opinions in the body: the Court's opinion (or per curiam) and each separate opinion, cut at
// the headings the Court prints at their start:
//   "JUSTICE BARRETT delivered the opinion of the Court." / "Justice Barrett delivered ..."
//   "PER CURIAM." / "Per Curiam."
//   "JUSTICE KAGAN, with whom JUSTICE SOTOMAYOR and JUSTICE JACKSON join, dissenting."
// A heading is one sentence at the start of a line, beginning with Justice / Chief Justice. Noted
// votes without an opinion ("JUSTICE JACKSON would deny the application for stay.") are read too.

const WHO = String.raw`(?:THE CHIEF JUSTICE|The Chief Justice|(?:CHIEF JUSTICE|Chief Justice|JUSTICE|Justice) [A-Z][A-Za-z'’-]+)`;
// The heading may run over several lines and contain "No." (e.g. "as it applies to No. 22–1219").
const HEAD_RE = new RegExp(String.raw`(^|\n)[ \t]*(${WHO}(?:,?\s(?:and\s)?${WHO})*,(?:[^.]|\b(?:No|Nos|n)\.\s){0,500}?(?:con-?\s*curring|dis-?\s*senting)[a-z ,\s–-]*\.)[*†‡\d]*[ \t]*(?=\n)`, "g");
const COURT_RE = new RegExp(String.raw`(^|\n)[ \t]*(?:(${WHO.replace(/ /g, "\\s+")})(?:\s+announced\s+the\s+judgment\s+of\s+the\s+Court\s+and)?\s+delivered\s+(?:the|an)\s+opinion\b|(PER CURIAM|Per Curiam)\.[ \t]*\n)`, "g");
const NOTED_RE = new RegExp(String.raw`(^|\n)[ \t]*(${WHO}(?:,? (?:and )?${WHO})*,? (would [^.]+|dissents?|concurs? in the judgment|took no part [^.]+)\.)`, "g");

const flat1 = (s) => String(s).replace(/([a-z])-\n([a-z])/g, "$1$2").replace(/\s+/g, " ").trim();
// Names in a heading: "THE CHIEF JUSTICE" is the Chief Justice on the roster.
function headingNames(span, roster) {
  const chief = roster.find((j) => j.title === "chief");
  const s = span.replace(/\b(?:THE CHIEF JUSTICE|The Chief Justice)\b/g, chief ? `Justice ${chief.key}` : "");
  return [...s.matchAll(/(?:CHIEF JUSTICE|Chief Justice|JUSTICE|Justice) ([A-Za-z][A-Za-z'’-]+)/g)].map((m) => m[1].toLowerCase().replace(/[’']/g, ""));
}

export function parseHeading(heading, roster) {
  const h = flat1(heading).replace(/[*†‡]/g, "").replace(/\.$/, "");
  const known = new Set(roster.map((j) => j.key));
  // "<authors>[, with whom <joiners> join[s][ limit][, and with whom ...]], <kind>"
  const k = /, ((?:concurring|dissenting)[^,]*(?:,? and (?:concurring|dissenting)[^,]*)*)$/.exec(h);
  if (!k) return null;
  const head = h.slice(0, k.index);
  const w = head.indexOf(", with whom ");
  const authors = headingNames(w < 0 ? head : head.slice(0, w), roster);
  const joins = [];
  if (w >= 0) {
    for (const g of head.slice(w + 2).split(/,?\s+and\s+(?=with whom )/)) {
      const m = /^with whom ([^]*?) joins?\b([^]*)$/.exec(g.trim());
      if (!m) return null;
      const limit = m[2].replace(/^[\s,]+|[\s,]+$/g, "") || null;
      for (const j of headingNames(m[1], roster)) joins.push({ justice: j, limit });
    }
  }
  const kind = opinionKind(k[1]);
  if (!authors.length || !kind || [...authors, ...joins.map((j) => j.justice)].some((x) => !known.has(x))) return null;
  return { kind, description: k[1], authors, joins };
}

// Opinions in the body, in order: [{ seq, kind, heading, authors, joins, text }]. The Court's
// opinion is seq 1 (kind "court" or "per_curiam"); text runs to the next heading. problems lists
// headings that matched the pattern but couldn't be read.
export function segmentOpinions(text, roster) {
  const t = String(text);
  const problems = [];
  const court = [...t.matchAll(COURT_RE)][0];
  if (!court) return { opinions: [], noted: [], problems: ["no start of the Court's opinion found"] };
  const courtAt = court.index + court[1].length;
  const heads = [...t.matchAll(HEAD_RE)].filter((m) => m.index > courtAt);
  const starts = [{ at: courtAt, court }].concat(heads.map((m) => ({ at: m.index + m[1].length, head: m })));
  let end = t.length;
  const note = t.search(/\n\s*Reporter[’']s Note\s*\n/);
  if (note > courtAt) end = note;
  const opinions = [];
  starts.forEach((s, i) => {
    const stop = i + 1 < starts.length ? starts[i + 1].at : end;
    const body = t.slice(s.at, stop).trim();
    if (s.court) {
      const pc = !!s.court[3];
      const first = flat1(body.split(/\n\s*\n/)[0]).slice(0, 600);
      opinions.push({ seq: 1, kind: pc ? "per_curiam" : "court", heading: pc ? "PER CURIAM." : first.split(/(?<=\.)\s/)[0], authors: pc ? [] : headingNames(s.court[2], roster), joins: [], text: body });
    } else {
      const head = flat1(s.head[2]).replace(/[*†‡]/g, "");
      const p = parseHeading(head, roster);
      if (!p) { problems.push(`unread heading: ${head}`); return; }
      opinions.push({ seq: opinions.length + 1, kind: p.kind, heading: head, authors: p.authors, joins: p.joins, text: body.slice(s.head[2].length).trim() });
    }
  });
  // Noted votes anywhere after the Court's opinion begins (per curiam orders print them at the end).
  const noted = [];
  for (const m of t.slice(courtAt).matchAll(NOTED_RE)) {
    const s = flat1(m[2]);
    if (/delivered|with whom|, (?:concurring|dissenting)/.test(s)) continue;
    const names = headingNames(s.replace(/ (?:would|dissents?|concurs?|took no part)\b[^]*$/, ""), roster);
    const what = /(would [^.]+|dissents?|concurs? in the judgment|took no part [^.]+)\.?$/.exec(s)?.[1];
    for (const k of names) noted.push({ justice: k, text: what, printed: s });
  }
  return { opinions, noted, problems };
}

// A per curiam's line, built from its own printed headings and noted votes (it has no syllabus
// line naming who joined): { court, writings, noPart, noted, problems } in parseOpinionLine's shape.
export function perCuriamParsed(seg) {
  const writings = seg.opinions.filter((o) => o.seq > 1).map((o) => ({ kind: o.kind, description: o.heading, authors: o.authors, joins: o.joins }));
  const noPart = seg.noted.filter((n) => /^took no part/.test(n.text)).map((n) => ({ justice: n.justice, detail: n.text }));
  const noted = seg.noted.filter((n) => !/^took no part/.test(n.text));
  return { court: { authors: [], joins: [], unanimous: false, per_curiam: true }, writings, noPart, noted, problems: [...seg.problems] };
}
// The verbatim line shown for a per curiam: its headings and noted votes, as printed.
export function perCuriamLine(seg) {
  return [...seg.opinions.map((o) => o.heading), ...new Set(seg.noted.map((n) => n.printed))].join(" ");
}
