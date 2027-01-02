import { lawHow } from "../../../lib/lawHow.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../../lib/db.js";
import { date, weekdayDate, billLabel, ordinal } from "../../lib/format.js";
import { tr } from "../../lib/lang.js";
import { isFinal } from "../../lib/voteKind.js";

// A bill's cloture or motion-to-proceed vote that failed.
const failedStep = (v) => Boolean(v.bill_number) && /^On (Cloture on the Motion to Proceed|the Cloture Motion|the Motion to Proceed)/i.test(v.question ?? "")
  && /^Failed|Rejected|Not Agreed/i.test(v.result ?? "");
import { votePath } from "../../lib/votePaths.js";
import { outcomeLine } from "../../lib/votePlain.js";
import { shortQuestion, questionLang } from "../../lib/voteMeaning.js";
import { billName } from "../../../lib/billTitles.js";
import { casePath, uniqueDecisions } from "../../lib/court.js";
import { signDeadline, congressEnds, overrideVotes } from "../../../lib/whatNext.js";
import { congressAt } from "../../../lib/congressBand.js";
import BranchTag from "../BranchTag.jsx";
import { eventStatus } from "../../../lib/billStatus.js";
import BillStatusPill from "../BillStatusPill.jsx";
import { etClockOf, clockText, etSuffix } from "../../lib/etClock.js";
import { sortKey, leadEntry } from "../../lib/timelineOrder.js";
import { textChanged } from "../../../lib/textChanged.js";
import { positionPlain } from "../../lib/votePlain.js";
import { usePlainSummaries } from "../../lib/plainSummaries.js";
import { PlainLead } from "../PlainSummary.jsx";
import BillGroup, { wordy } from "../BillGroup.jsx";
import { loadAmended, changedAfter } from "../../lib/earlierText.js";
import { outlastsCongress, vetoOutcome } from "../../lib/deskText.js";
import { useLastChecked, checkedAt } from "../../lib/lastChecked.js";
import TextReplaced from "../TextReplaced.jsx";

// One timeline for every branch: what happened in the last ten days, today, and what's scheduled for the
// next two weeks. Each entry: branch line, the bill or case, a bold line saying what happened, and a
// smaller detail line; each opens the record. Built from the record only, by fixed rules, the same for
// every party: final votes, bills sent to the President, vetoes, new laws, Supreme Court decisions, and
// the chambers' posted schedules. Newest first for the past, soonest first for what's ahead.
const DAY = 86_400_000;
const ET = "America/New_York";
const etYmd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: ET }).format(new Date(d));
const etTime = etClockOf;
const CH = { house: ["House", "Cámara"], senate: ["Senate", "Senado"] };
const BACK = 10, AHEAD = 14;

// A nomination as "Name · Position", read from the clerk's wording by a fixed rule ("Confirmation: Samuel D.
// Adkisson, of Tennessee, to be U.S. District Judge for the Eastern District of Tennessee"). The clerk's full
// wording stays on the vote page. Null when the wording doesn't follow that pattern.
export function nomineeLine(text) {
  const m = String(text ?? "").replace(/^\s*(?:Confirmation|Cloture(?: Motion)?|On the (?:Cloture Motion|Nomination))\s*:?\s*/i, "").match(/^(?:PN\d+\S*\s*[-–]\s*)?(.+?), of (?:[^,]+), to be (?:an? |the )?(.+?)\.?$/i);
  return m ? `${m[1].trim()} · ${m[2].charAt(0).toUpperCase()}${m[2].slice(1)}` : null;
}
const restates = (q, title, b) => /^(Pass|Confirm|Adopt|Agree to)\b/i.test(q) && !/(changes|amendment|conference|veto|reconsider|cloture|motion)/i.test(q)
  && (b ? q.toLowerCase().includes(billLabel(b).toLowerCase()) : title.toLowerCase().includes(q.replace(/^Confirm\s+/i, "").toLowerCase()));

// One line for several bills that share an event: "102 bills signed into law".
const GROUP = {
  signed: (n) => tr(`${n} bills signed into law`, `${n} proyectos firmados como ley`),
  unsigned: (n) => tr(`${n} bills became law without a signature`, `${n} proyectos se convirtieron en ley sin firma`),
  override: (n) => tr(`${n} bills became law over a veto`, `${n} proyectos se convirtieron en ley pese al veto`),
  vetoed: (n) => tr(`${n} bills vetoed`, `${n} proyectos vetados`),
  due: (n) => tr(`Last day to sign or veto ${n} bills`, `Último día para firmar o vetar ${n} proyectos`),
};
const billTo = (c, t, n) => `/bill/${c}/${t}/${n}`;

async function load(mine) {
  const today = etYmd(Date.now());
  const from = etYmd(Date.now() - BACK * DAY), until = etYmd(Date.now() + AHEAD * DAY);
  const COLS = "congress,bill_type,number,title,short_title,name,presented_date,vetoed_date,became_law_date,law_number,latest_action_text,summary_text_replaced";
  const [votesR, deskR, vetoR, lawR, courtR, upR, floorR] = await Promise.all([
    db.from("votes").select("vote_id,chamber,voted_at,question,description,document_name,result,required,yea_total,nay_total,source_url,bill_congress,bill_type,bill_number,amendment_ref")
      .gte("voted_at", `${from}T00:00:00Z`).order("voted_at", { ascending: false }).limit(300),
    db.from("bills").select(COLS).gte("presented_date", etYmd(Date.now() - 30 * DAY)).is("vetoed_date", null).is("became_law_date", null),
    db.from("bills").select(COLS).gte("vetoed_date", from),
    db.from("bills").select(COLS).gte("became_law_date", from),
    db.from("court_cases").select("term,docket,case_name,decided,vote_majority,vote_dissent").gte("decided", from).order("decided", { ascending: false }).limit(20),
    db.from("upcoming_events").select("event_id,kind,event_date,event_time,chamber,title,category,bill_refs").gte("event_date", today).lte("event_date", until).limit(500),
    db.from("house_floor_days").select("legislative_day,finished,next_convenes").order("legislative_day", { ascending: false }).limit(1),
  ]);
  const lawDates = await fetch("/data/key-dates.json").then((x) => (x.ok ? x.json() : null)).catch(() => null);
  const amended = await loadAmended().catch(() => new Map());
  const events = [];
  const add = (e) => events.push(e);

  // Names for the bills that votes were on.
  // Final votes, plus a bill's cloture or take-up vote when it fails: a failed one is the event that stops
  // the bill for now (#54: the NDAA's 56–42 cloture vote, 60 needed). Successful ones stay out.
  const votes = (votesR.data ?? []).filter((v) => isFinal(v) || failedStep(v));
  const nums = [...new Set(votes.filter((v) => v.bill_number).map((v) => v.bill_number))];
  const names = new Map();
  if (nums.length) {
    const { data } = await db.from("bills").select("congress,bill_type,number,title,short_title,name,summary_text_replaced").in("number", nums);
    for (const b of data ?? []) names.set(`${b.congress}-${b.bill_type}-${b.number}`, b);
  }

  for (const v of votes) {
    const b = v.bill_number ? names.get(`${v.bill_congress}-${v.bill_type}-${v.bill_number}`) : null;
    const ov = overrideVotes([v])[0];
    const o = outcomeLine(v);
    const ch = CH[v.chamber];
    // A group vote on many nominations (#55): how many, from the PN numbers in the question; who they are is on the vote page.
    const group = /^On the Nomination PN\S+ and PN/i.test(v.question ?? "") ? String(v.question).split(/\s+and\s+/).length : 0;
    const early = changedAfter(v, amended);
    const title = early ? `${billLabel(b ?? { bill_type: v.bill_type, number: v.bill_number })} · ${(v.chamber === "house" && v.description) || shortQuestion(v) || v.question}` : b ? `${billLabel(b)} · ${billName(b)}` : group ? tr(`${group} nominations in one vote`, `${group} nominaciones en una sola votación`)
      : nomineeLine(v.description) || (v.description || shortQuestion(v) || v.question);
    // Which language each line is in, so a screen reader reads it with the right voice: the clerk's words are
    // English, our plain wording of the question is in the page's language.
    const clerkTitle = early ? v.chamber === "house" && v.description : b || nomineeLine(v.description) || v.description;
    const titleLang = group && !b && !early ? undefined : clerkTitle ? "en" : questionLang(v);
    const ask = `${tr("Question", "Pregunta")}: `;
    let event, detail, detailLang, label;
    if (ov) {
      event = ov.passed ? tr(`Veto overridden ${ov.yea}–${ov.nay}`, `Veto anulado ${ov.yea}–${ov.nay}`) : tr(`Override fell short ${ov.yea}–${ov.nay}`, `No se anuló el veto ${ov.yea}–${ov.nay}`);
      detail = tr(`The ${ch[0]} needed two-thirds of those voting: ${ov.needed} of ${ov.yea + ov.nay}.`, `${ch[1] === "Cámara" ? "La Cámara" : "El Senado"} necesitaba dos tercios de los votantes: ${ov.needed} de ${ov.yea + ov.nay}.`);
    } else if (failedStep(v)) {
      const q = v.question ?? "";
      const what = /^On Cloture on the Motion to Proceed/i.test(q) ? ["start debate", "iniciar el debate"] : /^On the Cloture Motion/i.test(q) ? ["end debate", "cerrar el debate"] : ["take it up", "considerarlo"];
      const need = /3\/5/.test(v.required ?? "") ? tr("; three-fifths of senators needed", "; se necesitaban tres quintos de los senadores") : "";
      event = tr(`${ch[0]} vote to ${what[0]} failed${o.tally ? ` ${o.tally}` : ""}`, `Falló la votación ${ch[1] === "Cámara" ? "de la Cámara" : "del Senado"} para ${what[1]}${o.tally ? ` ${o.tally}` : ""}`) + need;
      label = ask; detail = v.question; detailLang = "en";
    } else {
      event = tr(`${o.word} in the ${ch[0]}${o.tally ? ` ${o.tally}` : ""}`, `${o.word} en ${ch[1] === "Cámara" ? "la Cámara" : "el Senado"}${o.tally ? ` ${o.tally}` : ""}`);
      const q = shortQuestion(v);
      // No "Question:" line when it only restates the title (pass the bill shown, confirm the nominee shown).
      if (o.need) event += `; ${o.need}`;
      detail = group ? tr("See who was confirmed, and how each senator voted.", "Vea a quiénes se confirmó y cómo votó cada senador.")
        : q && restates(q, title, b) ? null : q || v.question;
      if (!group) { detailLang = q ? questionLang(v) : "en"; if (q && detail) label = ask; }
    }
    // The override that completes the pair (both chambers) is the step that makes the bill law.
    const otherPassed = ov && votes.some((x) => x !== v && x.bill_number === v.bill_number && x.bill_type === v.bill_type && x.chamber !== v.chamber
      && x.voted_at < v.voted_at && overrideVotes([x])[0]?.passed);
    // What a completed step means, by the same rules as the bill page (#29): the second override makes it
    // law; agreeing to the other chamber's changes means both have passed the same text.
    if (ov?.passed && otherPassed) detail = tr("Both chambers have overridden the veto, so it becomes law without the President's signature.", "Ambas cámaras anularon el veto, así que se convierte en ley sin la firma del Presidente.");
    else if (!ov && /Motion to Concur/i.test(`${v.question} ${v.description ?? ""}`) && !/with an amendment/i.test(`${v.question} ${v.description ?? ""}`) && /^(Passed|Agreed|Motion Agreed)/i.test(v.result ?? ""))
      detail = `${detail ? `${detail}. ` : ""}${tr("Both chambers have now passed the same text. Next, it is sent to the President.", "Ambas cámaras ya aprobaron el mismo texto. Ahora se envía al Presidente.")}`;
    // The other chamber changed the text (#53): the title may be from an earlier version.
    const changed = b && textChanged({ bill_type: v.bill_type }, [v]);
    // Text replaced outright: the entry names the new parts instead (TextReplaced), on the vote that settled it.
    const rep = changed && !early && b.summary_text_replaced ? b : null;
    if (changed && !rep) detail = `${detail ? `${detail} ` : ""}${changed.chamber === "house" ? tr("The House changed this bill's text; the title may be from an earlier version.", "La Cámara cambió el texto de este proyecto; el título puede ser de una versión anterior.") : tr("The Senate changed this bill's text; the title may be from an earlier version.", "El Senado cambió el texto de este proyecto; el título puede ser de una versión anterior.")}`;
    const st = !v.bill_number || failedStep(v) ? null : ov ? (ov.passed && otherPassed ? "law" : eventStatus(ov.passed ? "overridden" : "sustained"))
      : /^(Passed|Agreed|Motion Agreed)/i.test(v.result ?? "") ? (["hres", "sres"].includes(String(v.bill_type).toLowerCase()) ? "adopted" : eventStatus("passed")) : /^(Failed|Rejected|Not Agreed)/i.test(v.result ?? "") ? eventStatus("failed") : null;
    const step = st === "law" ? "law" : ov ? "override" : failedStep(v) ? "other" : ["hr", "s", "hjres", "sjres"].includes(String(v.bill_type).toLowerCase()) && !early ? "billVote" : "vote";
    add({ key: v.vote_id, step, vote: v, rep, b: changed || early ? null : b, at: v.voted_at, day: etYmd(v.voted_at), time: etTime(v.voted_at), clock: true, body: v.chamber, title, titleLang, event, label, detail, detailLang, to: votePath(v), status: st });
  }

  for (const b of vetoR.data ?? []) {
    const overrides = overrideVotes(votes.filter((v) => v.bill_congress === b.congress && v.bill_type === b.bill_type && v.bill_number === b.number));
    add({ key: `veto-${b.bill_type}${b.number}`, step: "vetoed", many: GROUP.vetoed, b, day: b.vetoed_date, body: "president", status: eventStatus("vetoed"), title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: tr("Vetoed", "Vetado"),
      detail: vetoOutcome(b, overrides, today) ?? tr("A vetoed bill becomes law only if two-thirds of the House and of the Senate vote to override.", "Un proyecto vetado solo se convierte en ley si dos tercios de la Cámara y del Senado votan para anular el veto."),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
  }
  for (const b of lawR.data ?? []) {
    add({ key: `law-${b.bill_type}${b.number}`, step: "law", many: GROUP[lawHow(b)], b, status: "law", day: b.became_law_date, body: b.vetoed_date ? "congress" : "president", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: { signed: tr("Signed into law", "Firmado como ley"),
        unsigned: tr("Became law without signature", "Se convirtió en ley sin firma"),
        override: tr("Became law over a veto", "Se convirtió en ley pese al veto") }[lawHow(b)],
      detail: /private/i.test(b.law_number ?? "") ? b.law_number : b.law_number ? tr(`Public Law ${b.law_number.replace(/^(Public Law|P\.?L\.?)\s*/i, "")}.`, `Ley Pública ${b.law_number.replace(/^(Public Law|P\.?L\.?)\s*/i, "")}.`) : null,
      to: billTo(b.congress, b.bill_type, b.number) });
  }
  // White House notices (#90): signed or vetoed per the White House, not yet on Congress.gov.
  const deskBills = deskR.data ?? [];
  const wh = deskBills.length ? (await db.from("white_house_notices").select("congress,bill_type,number,action,action_date,url").gte("action_date", from)).data ?? [] : [];
  for (const b of deskBills) {
    const n = wh.find((x) => x.congress === b.congress && x.bill_type === b.bill_type && x.number === b.number);
    if (!n) continue;
    b.wh = true;
    add({ key: `wh-${b.bill_type}${b.number}`, step: n.action === "signed" ? "law" : "vetoed", many: n.action === "signed" ? GROUP.signed : GROUP.vetoed, b, status: eventStatus(n.action === "signed" ? "law" : "vetoed"), day: n.action_date, body: "president", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: n.action === "signed" ? tr("Signed into law", "Firmado como ley") : tr("Vetoed", "Vetado"),
      detail: tr("According to the White House; Congress.gov hasn't posted it yet.", "Según la Casa Blanca; Congress.gov aún no lo ha publicado."),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
  }
  for (const b of deskBills) {
    if (b.wh) continue;
    const due = signDeadline(b.presented_date);
    // While the deadline is ahead the bill is listed there, once; after it, say the outcome isn't posted.
    if (due < today && b.presented_date >= from) add({ key: `sent-${b.bill_type}${b.number}`, step: "other", b, status: null, day: due, body: "congress", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: tr("Deadline to sign or veto passed", "Venció el plazo para firmar o vetar"),
      detail: tr("The outcome isn't in the public record yet.", "El resultado aún no está en el registro público."),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
    if (due >= today && due <= until) add({ key: `due-${b.bill_type}${b.number}`, due: true, many: GROUP.due, b, day: due, ahead: true, body: "president", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: tr("Last day to sign or veto", "Último día para firmar o vetar"),
      // The rule for an unsigned bill is said once, over the list (DueRule); here only the case it doesn't cover.
      detail: outlastsCongress(due, b.congress) ? tr(`Congress ${congressEnds(b.congress) < today ? "ended" : "ends"} first, on ${date(congressEnds(b.congress))}. A bill left unsigned doesn't become law.`, `El Congreso ${congressEnds(b.congress) < today ? "terminó" : "termina"} antes, el ${date(congressEnds(b.congress))}. Un proyecto sin firmar no se convierte en ley.`) : null,
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
  }
  for (const c of uniqueDecisions(courtR.data ?? [])) {
    add({ key: `court-${c.term}-${c.docket}`, step: "court", day: c.decided, body: "court", title: String(c.case_name).replace(/\s*Revisions?\s*:.*$/i, ""), titleLang: "en",
      event: c.vote_majority != null ? tr(`Decided ${c.vote_majority}–${c.vote_dissent ?? 0}`, `Decidido ${c.vote_majority}–${c.vote_dissent ?? 0}`) : tr("Decided", "Decidido"),
      detail: tr("Read the opinion and how each justice joined.", "Lea la opinión y cómo se sumó cada juez."), to: casePath(c) });
  }

  // What's scheduled.
  const up = upR.data ?? [];
  for (const e of up.filter((x) => x.kind === "convene")) {
    const own = e.title && !/^(senate\s+)?(convenes?|meets)\b/i.test(e.title);
    add({ key: e.event_id, meets: true, day: e.event_date, ahead: true, time: e.event_time ? clockText(e.event_time) : null, clock: Boolean(e.event_time), body: "senate",
      event: tr("Senate meets", "Sesiona el Senado"), detail: own ? e.title : tr("Floor session.", "Sesión en el pleno."), detailLang: own ? "en" : undefined, to: "/week#coming-up" });
  }
  const floorDay = floorR.data?.[0];
  if (floorDay?.finished && floorDay.next_convenes && new Date(floorDay.next_convenes) > new Date()) {
    add({ key: "house-next", meets: true, day: etYmd(floorDay.next_convenes), ahead: true, time: etTime(floorDay.next_convenes), clock: true, body: "house",
      event: tr("House meets", "Sesiona la Cámara"), detail: tr("As announced when the House adjourned.", "Según se anunció al levantar la sesión."), to: "/week#coming-up" });
  }
  const floor = up.filter((x) => x.kind === "floor");
  const floorWeeks = [...new Set(floor.map((x) => x.event_date))];
  for (const wk of floorWeeks) {
    const items = floor.filter((x) => x.event_date === wk);
    add({ key: `floor-${wk}`, day: wk, ahead: true, body: "house", event: tr(`${items.length} bills on the House floor schedule`, `${items.length} proyectos en la agenda del pleno de la Cámara`),
      detail: items.slice(0, 2).map((x) => x.title).join(" · ") + (items.length > 2 ? " …" : ""), detailLang: "en", to: "/week#coming-up" });
  }
  const hearings = up.filter((x) => !["floor", "convene"].includes(x.kind));
  for (const d of [...new Set(hearings.map((x) => x.event_date))]) {
    const hs = hearings.filter((x) => x.event_date === d);
    const bodies = new Set(hs.map((x) => x.chamber));
    add({ key: `hear-${d}`, day: d, ahead: true, body: bodies.size === 1 ? [...bodies][0] : "congress",
      event: tr(`${hs.length} committee ${hs.length === 1 ? "hearing or meeting" : "hearings and meetings"}`, `${hs.length} ${hs.length === 1 ? "audiencia o reunión" : "audiencias y reuniones"} de comités`),
      detail: hs.slice(0, 2).map((x) => x.title).join(" · ") + (hs.length > 2 ? " …" : ""), detailLang: "en", to: "/hearings" });
  }
  // By the clock, not the date: the change of Congress stays listed until noon on Jan 3 itself.
  const c = congressAt(new Date()), ends = congressEnds(c);
  if (ends >= today && ends <= etYmd(Date.now() + 30 * DAY)) {
    add({ key: "congress-ends", day: ends, ahead: true, time: tr("Noon", "Mediodía"), body: "congress",
      event: tr(`The ${ordinal(c)} Congress ends; the ${ordinal(c + 1)} begins`, `Termina el ${ordinal(c)} Congreso; comienza el ${ordinal(c + 1)}`),
      detail: tr("Members elected in November take office. Bills already sent to the President can still be signed until their deadline.", "Asumen los miembros elegidos en noviembre. Los proyectos ya enviados al Presidente aún pueden firmarse hasta su plazo."),
      to: "/learn/congress-day-to-day" });
  }

  // How the reader's own members voted, for the votes listed (from their last lookup on this device).
  const voteIds = events.filter((e) => e.vote).map((e) => e.vote.vote_id);
  if (mine?.size && voteIds.length) {
    const { data } = await db.from("vote_position_details").select("vote_id,bioguide_id,last_name,position").in("vote_id", voteIds).in("bioguide_id", [...mine]);
    for (const e of events) if (e.vote) e.mine = (data ?? []).filter((x) => x.vote_id === e.vote.vote_id).sort((a, z) => a.last_name.localeCompare(z.last_name));
  }
  const meets = events.filter((e) => e.meets).sort((a, z) => sortKey(a) - sortKey(z));
  const grouped = groupSame(events.filter((e) => !e.meets));
  const past = grouped.filter((e) => !e.ahead && e.day <= today).sort((a, z) => sortKey(z) - sortKey(a));
  const ahead = grouped.filter((e) => e.ahead && e.day >= today).sort((a, z) => sortKey(a) - sortKey(z));
  // Dates the Constitution or a law sets (public/data/key-dates.json), after those already listed.
  const taken = new Set(ahead.filter((e) => e.key === "congress-ends").map((e) => e.day));
  // Once this Congress has begun, its own start date is no longer ahead, even for the rest of that day.
  taken.add(congressEnds(c - 1));
  const later = (lawDates?.dates ?? []).filter((x) => x.date >= today && !taken.has(x.date)).sort((a, z) => a.date.localeCompare(z.date)).slice(0, 3);
  return { today, past, ahead, meets, later };
}

// Entries that share a day, branch, event and detail (106 bills sent to the President the same day,
// each with the same deadline) become one entry listing the bills, so the shared facts show once and
// the bills' names carry the weight. A fixed rule: the same for every bill and party. Names in
// alphabetical order.
function groupSame(events) {
  const out = [], at = new Map();
  for (const e of events) {
    if (!e.title || e.clock) { out.push(e); continue; }
    const k = [e.day, e.body, e.event, e.detail, e.status].join("|");
    const g = at.get(k);
    if (!g) { const first = { ...e, members: [e] }; at.set(k, first); out.push(first); continue; }
    g.members.push(e);
  }
  for (const g of out) {
    if (!g.members) continue;
    if (g.members.length === 1) { delete g.members; continue; }
    g.members.sort((a, z) => a.title.localeCompare(z.title));
    g.key = `group-${g.key}`;
  }
  return out;
}

// The detail line: "Question:" in the page's language, then the question in its own.
const Detail = ({ e }) => <>{e.label}<span lang={e.detailLang}>{e.detail}</span></>;

const eventText = (e) => (e.members ? e.many?.(e.members.length) ?? `${e.event}: ${tr(`${e.members.length} bills`, `${e.members.length} proyectos`)}` : e.event);

// Branch and time on the left, wrapping among themselves; the status pill keeps the right end (#77).
const Top = ({ e, day }) => (
  <span className="tl-top">
    <span className="tl-where"><BranchTag body={e.body} compact />{day && <span className="tl-time">{day}</span>}{e.time && <span className="tl-time">{e.time}{e.clock && /\d:\d\d/.test(e.time) ? etSuffix() : ""}</span>}</span>
    <BillStatusPill status={e.status} />
  </span>
);

function GroupBills({ e, shown, bar, compact }) {
  const bills = e.members.map((m) => m.b).filter(Boolean);
  const to = new Map(e.members.filter((m) => m.b).map((m) => [m.b, m.to]));
  return <BillGroup bills={bills} shown={shown} bar={bar} compact={compact} to={(b) => to.get(b)} />;
}

// What a single entry is about: the bill or case, its plain line, and the smaller details. A long legal title
// goes under the plain line when there is one (#79).
function About({ e, plain }) {
  const lead = e.b && plain.get(`${e.b.congress}-${String(e.b.bill_type).toLowerCase()}-${e.b.number}`) && <span className="bg-lead"><PlainLead map={plain} bill={e.b} linked={false} /></span>;
  const title = e.title && <span className="tl-title" lang={e.titleLang}>{e.title}</span>;
  return (
    <>
      {lead && wordy(billName(e.b)) ? <>{lead}{title}</> : <>{title}{lead}</>}
      <TextReplaced bill={e.b ?? e.rep} />
      {e.detail && <span className="tl-detail"><Detail e={e} /></span>}
      {e.mine?.length > 0 && <span className="tl-mine">{tr("Your members: ", "Sus miembros: ")}{e.mine.map((p) => `${p.last_name}, ${positionPlain(p.position)}`).join(" · ")}</span>}
    </>
  );
}

// The one large item: the latest day's furthest step (leadEntry in src/lib/timelineOrder.js).
function Lead({ e, plain, today }) {
  const day = e.day === today ? tr("Today", "Hoy") : weekdayDate(e.day, "short");
  return (
    <article className={`tl-lead${e.status ? ` bs-${e.status}` : ""}`}>
      <Top e={e} day={day} />
      {e.members ? (
        <>
          <h3>{eventText(e)}</h3>
          {e.detail && <p className="tl-detail"><Detail e={e} /></p>}
          <GroupBills e={e} shown={3} bar />
        </>
      ) : (
        <Link to={e.to} className="tl-lead-link"><h3>{e.event}</h3><About e={e} plain={plain} /></Link>
      )}
    </article>
  );
}

function Entry({ e, plain }) {
  const cls = `tl-item${e.status ? ` bs-${e.status}` : ""}`;
  if (e.members) return (
    <li className={`${cls} tl-grouped`}>
      <div className="tl-link">
        <Top e={e} />
        <span className="tl-event">{eventText(e)}</span>
        {e.detail && <span className="tl-detail"><Detail e={e} /></span>}
        <GroupBills e={e} shown={!e.ahead && e.members.length <= 3 ? 3 : 0} compact={e.members.length <= 3} />
      </div>
    </li>
  );
  return (
    <li className={cls}>
      <Link to={e.to} className="tl-link"><Top e={e} /><span className="tl-event">{e.event}</span><About e={e} plain={plain} /></Link>
    </li>
  );
}

// One column, with the day at the left of its entries; the first `show` entries, the rest one tap away.
function Column({ id, title, lead = null, items, show, empty, plain, today, before = null, after = null }) {
  const days = (list) => {
    const out = [];
    for (const e of list) {
      if (!out.length || out.at(-1).day !== e.day) out.push({ day: e.day, items: [] });
      out.at(-1).items.push(e);
    }
    return out;
  };
  const render = (list) => days(list).map((d) => (
    <div key={d.day} className="tl-day">
      <h3 className="tl-dayname">{d.day === today ? tr("Today", "Hoy") : weekdayDate(d.day, "short")}</h3>
      <ul className="tl-list">{d.items.map((e) => <Entry key={e.key} e={e} plain={plain} />)}</ul>
    </div>
  ));
  return (
    <section className={`tl-group tl-${id}`} aria-labelledby={`tl-${id}-h`}>
      <h2 id={`tl-${id}-h`}>{title}</h2>
      {lead && <Lead e={lead} plain={plain} today={today} />}
      {before}
      {!items.length ? !lead && <p className="fine">{empty}</p> : render(items.slice(0, show))}
      {items.length > show && (
        <details className="fold fold-inline">
          <summary><span className="fold-title">{tr(`${items.length - show} more`, `${items.length - show} más`)}</span></summary>
          {render(items.slice(show))}
        </details>
      )}
      {after}
    </section>
  );
}

// What happens to a bill the President leaves unsigned, once for every deadline listed (#75).
const DueRule = () => (
  <p className="tl-rule">{tr("Bills the President neither signs nor vetoes by their last day become law without a signature. If Congress has adjourned for good by then, they don't (a \"pocket veto\").",
    "Los proyectos que el Presidente no firma ni veta en su último día se convierten en ley sin firma. Si para entonces el Congreso levantó sus sesiones definitivamente, no (un \"veto de bolsillo\").")} <Link to="/methods#what-next">{tr("The rules", "Las reglas")}</Link></p>
);

function Checked() {
  const c = useLastChecked();
  if (!c?.bills && !c?.votes) return null;
  return <>{" "}{c.bills && tr(`Congress.gov last checked ${checkedAt(c.bills)}.`, `Última revisión de Congress.gov: ${checkedAt(c.bills)}.`)}
    {c.votes && tr(` Votes last checked ${checkedAt(c.votes)}.`, ` Última revisión de votaciones: ${checkedAt(c.votes)}.`)}{" "}
    <Link to="/status">{tr("Site status", "Estado del sitio")}</Link>.</>;
}

const SHOW = 4;
export default function Timeline({ mine }) {
  const [s, setS] = useState(null);
  const who = [...(mine ?? [])].sort().join(",");
  useEffect(() => { let live = true; load(mine).then((x) => live && setS(x), () => live && setS({ failed: true })); return () => { live = false; }; }, [who]); // eslint-disable-line react-hooks/exhaustive-deps
  const plain = usePlainSummaries([...(s?.past ?? []), ...(s?.ahead ?? [])].filter((e) => !e.members && e.b).map((e) => e.b));
  if (!s) return <section className="home-timeline" aria-busy="true"><div className="tl-group"><h2>{tr("What just happened", "Lo que acaba de pasar")}</h2><p className="fine">{tr("Loading…", "Cargando…")}</p></div></section>;
  if (s.failed) return <p className="notice">{tr("Couldn't load what's happening right now. Try again shortly.", "No se pudo cargar lo que está pasando. Inténtelo de nuevo en un momento.")}</p>;
  const lead = leadEntry(s.past), rest = s.past.filter((e) => e !== lead);
  const meetLine = s.meets.length > 0 && (
    <p className="tl-meets"><strong>{tr("Next in session", "Próximas sesiones")}:</strong> {s.meets.filter((e, i) => s.meets.findIndex((x) => x.body === e.body) === i).map((e, i) => (
      <span key={e.key}>{i > 0 && " · "}{CH[e.body] ? tr(...CH[e.body]) : ""}, {e.day === s.today ? tr("today", "hoy") : weekdayDate(e.day, "short")}{e.time ? ` ${e.time}${e.clock ? etSuffix() : ""}` : ""}</span>
    ))}</p>
  );
  const laterList = s.later.length > 0 && (
    <div className="key-dates">
      <h3>{tr("Later dates set by law", "Fechas posteriores fijadas por ley")}</h3>
      <ul className="plain">
        {s.later.map((x) => (
          <li key={x.date + x.en}>
            <span className="kd-date">{date(x.date)}{x.time_en ? `, ${tr(x.time_en, x.time_es)}` : ""}</span>
            <Link to={x.to} className="kd-what">{tr(x.en, x.es)}</Link>
            <a className="kd-src" href={x.url} rel="noopener">{tr(x.source_en, x.source_es)}</a>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="home-timeline">
      <Column id="past" title={tr("What just happened", "Lo que acaba de pasar")} lead={lead} items={rest} show={SHOW - 1} plain={plain} today={s.today}
        empty={tr("Nothing in the last ten days.", "Nada en los últimos diez días.")}
        after={<p className="tl-all"><Link to="/week" className="button-secondary">{tr("See all updates", "Ver todas las novedades")}</Link></p>} />
      <Column id="ahead" title={tr("What comes next", "Lo que sigue")} items={s.ahead} show={SHOW} plain={plain} today={s.today} before={<>{meetLine}{s.ahead.some((e) => e.due) && <DueRule />}</>} after={laterList || null}
        empty={tr("Nothing posted for the next two weeks yet.", "Aún no hay nada publicado para las próximas dos semanas.")} />
      <p className="fine tl-source">{tr("The last ten days and the next two weeks, from the House and Senate clerks, Congress.gov, the White House and the Supreme Court. Final votes only; every vote is under ", "Los últimos diez días y las próximas dos semanas. Fuentes: secretarías de la Cámara y el Senado, Congress.gov, la Casa Blanca y la Corte Suprema. Solo votaciones finales; todas están en ")}<Link to="/votes">{tr("Votes", "Votaciones")}</Link>. {tr("Schedules can change.", "Las agendas pueden cambiar.")}<Checked />{" "}<Link to="/methods#home-lead">{tr("How the first item is chosen", "Cómo se elige el primer elemento")}</Link>.</p>
    </div>
  );
}
