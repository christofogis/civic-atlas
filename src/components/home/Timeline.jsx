import { lawHow } from "../../../lib/lawHow.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../../lib/db.js";
import { date, weekdayDate, billLabel } from "../../lib/format.js";
import { tr } from "../../lib/lang.js";
import { isFinal } from "../../lib/voteKind.js";

// A bill's cloture or motion-to-proceed vote that failed.
const failedStep = (v) => Boolean(v.bill_number) && /^On (Cloture on the Motion to Proceed|the Cloture Motion|the Motion to Proceed)/i.test(v.question ?? "")
  && /^Failed|Rejected|Not Agreed/i.test(v.result ?? "");
import { votePath } from "../../lib/votePaths.js";
import { outcomeLine } from "../../lib/votePlain.js";
import { shortQuestion } from "../../lib/voteMeaning.js";
import { billName } from "../../../lib/billTitles.js";
import { casePath, uniqueDecisions } from "../../lib/court.js";
import { signDeadline, congressEnds, overrideVotes } from "../../../lib/whatNext.js";
import { congressOn } from "../../../lib/congress.js";
import BranchTag from "../BranchTag.jsx";
import { eventStatus } from "../../../lib/billStatus.js";
import BillStatusPill from "../BillStatusPill.jsx";
import { etClockOf, clockText, etSuffix } from "../../lib/etClock.js";
import { sortKey } from "../../lib/timelineOrder.js";
import { textChanged } from "../../../lib/textChanged.js";

// One timeline for every branch: what happened in the last ten days, today, and what's scheduled for the
// next two weeks. Each entry: branch line, the bill or case, a bold line saying what happened, and a
// smaller detail line; each opens the record. Built from the record only, by fixed rules, the same for
// every party: final votes, bills sent to the President, vetoes, new laws, Supreme Court decisions, and
// the chambers' posted schedules. Newest first for the past, soonest first for what's ahead.
const DAY = 86_400_000;
const ET = "America/New_York";
const etYmd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: ET }).format(new Date(d));
const etTime = etClockOf;
const shortDate = (ymd) => { const [y, m, d] = ymd.split("-"); return `${+m}/${+d}/${y.slice(2)}`; };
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

const billTo = (c, t, n) => `/bill/${c}/${t}/${n}`;

async function load() {
  const today = etYmd(Date.now());
  const from = etYmd(Date.now() - BACK * DAY), until = etYmd(Date.now() + AHEAD * DAY);
  const COLS = "congress,bill_type,number,title,short_title,name,presented_date,vetoed_date,became_law_date,law_number,latest_action_text";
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
  const events = [];
  const add = (e) => events.push(e);

  // Names for the bills that votes were on.
  // Final votes, plus a bill's cloture or take-up vote when it fails: a failed one is the event that stops
  // the bill for now (#54: the NDAA's 56–42 cloture vote, 60 needed). Successful ones stay out.
  const votes = (votesR.data ?? []).filter((v) => isFinal(v) || failedStep(v));
  const nums = [...new Set(votes.filter((v) => v.bill_number).map((v) => v.bill_number))];
  const names = new Map();
  if (nums.length) {
    const { data } = await db.from("bills").select("congress,bill_type,number,title,short_title,name").in("number", nums);
    for (const b of data ?? []) names.set(`${b.congress}-${b.bill_type}-${b.number}`, b);
  }

  for (const v of votes) {
    const b = v.bill_number ? names.get(`${v.bill_congress}-${v.bill_type}-${v.bill_number}`) : null;
    const ov = overrideVotes([v])[0];
    const o = outcomeLine(v);
    const ch = CH[v.chamber];
    // A group vote on many nominations (#55): how many, from the PN numbers in the question; who they are is on the vote page.
    const group = /^On the Nomination PN\S+ and PN/i.test(v.question ?? "") ? String(v.question).split(/\s+and\s+/).length : 0;
    const title = b ? `${billLabel(b)} · ${billName(b)}` : group ? tr(`${group} nominations in one vote`, `${group} nominaciones en una sola votación`)
      : nomineeLine(v.description) || (v.description || shortQuestion(v) || v.question);
    let event, detail;
    if (ov) {
      event = ov.passed ? tr(`Veto overridden ${ov.yea}–${ov.nay}`, `Veto anulado ${ov.yea}–${ov.nay}`) : tr(`Override fell short ${ov.yea}–${ov.nay}`, `No se anuló el veto ${ov.yea}–${ov.nay}`);
      detail = tr(`The ${ch[0]} needed two-thirds of those voting: ${ov.needed} of ${ov.yea + ov.nay}.`, `${ch[1] === "Cámara" ? "La Cámara" : "El Senado"} necesitaba dos tercios de los votantes: ${ov.needed} de ${ov.yea + ov.nay}.`);
    } else if (failedStep(v)) {
      const q = v.question ?? "";
      const what = /^On Cloture on the Motion to Proceed/i.test(q) ? ["start debate", "iniciar el debate"] : /^On the Cloture Motion/i.test(q) ? ["end debate", "cerrar el debate"] : ["take it up", "considerarlo"];
      const need = /3\/5/.test(v.required ?? "") ? tr("; three-fifths of senators needed", "; se necesitaban tres quintos de los senadores") : "";
      event = tr(`${ch[0]} vote to ${what[0]} failed${o.tally ? ` ${o.tally}` : ""}`, `Falló la votación ${ch[1] === "Cámara" ? "de la Cámara" : "del Senado"} para ${what[1]}${o.tally ? ` ${o.tally}` : ""}`) + need;
      detail = `${tr("Question", "Pregunta")}: ${v.question}`;
    } else {
      event = tr(`${o.word} in the ${ch[0]}${o.tally ? ` ${o.tally}` : ""}`, `${o.word} en ${ch[1] === "Cámara" ? "la Cámara" : "el Senado"}${o.tally ? ` ${o.tally}` : ""}`);
      const q = shortQuestion(v);
      // No "Question:" line when it only restates the title (pass the bill shown, confirm the nominee shown).
      detail = group ? tr("See who was confirmed, and how each senator voted.", "Vea a quiénes se confirmó y cómo votó cada senador.")
        : q && restates(q, title, b) ? null : q ? `${tr("Question", "Pregunta")}: ${q}` : v.question;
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
    if (changed) detail = `${detail ? `${detail} ` : ""}${changed.chamber === "house" ? tr("The House changed this bill's text; the title may be from an earlier version.", "La Cámara cambió el texto de este proyecto; el título puede ser de una versión anterior.") : tr("The Senate changed this bill's text; the title may be from an earlier version.", "El Senado cambió el texto de este proyecto; el título puede ser de una versión anterior.")}`;
    const st = !v.bill_number || failedStep(v) ? null : ov ? (ov.passed && otherPassed ? "law" : eventStatus(ov.passed ? "overridden" : "sustained"))
      : /^(Passed|Agreed)/i.test(v.result ?? "") ? (["hres", "sres"].includes(String(v.bill_type).toLowerCase()) ? "adopted" : eventStatus("passed")) : /^(Failed|Rejected|Not Agreed)/i.test(v.result ?? "") ? eventStatus("failed") : null;
    add({ key: v.vote_id, at: v.voted_at, day: etYmd(v.voted_at), time: etTime(v.voted_at), clock: true, body: v.chamber, title, titleLang: group ? undefined : "en", event, detail, detailLang: group ? undefined : "en", to: votePath(v), status: st });
  }

  for (const b of vetoR.data ?? []) {
    add({ key: `veto-${b.bill_type}${b.number}`, day: b.vetoed_date, body: "president", status: eventStatus("vetoed"), title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: tr(`Vetoed ${shortDate(b.vetoed_date)}`, `Vetado ${shortDate(b.vetoed_date)}`),
      detail: tr("It goes back to Congress. It becomes law only if two-thirds of the House and of the Senate vote to override.", "Vuelve al Congreso. Solo se convierte en ley si dos tercios de la Cámara y del Senado votan para anular el veto."),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
  }
  for (const b of lawR.data ?? []) {
    add({ key: `law-${b.bill_type}${b.number}`, status: "law", day: b.became_law_date, body: b.vetoed_date ? "congress" : "president", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: { signed: tr(`Signed into law ${shortDate(b.became_law_date)}`, `Firmado como ley ${shortDate(b.became_law_date)}`),
        unsigned: tr(`Became law without signature ${shortDate(b.became_law_date)}`, `Se convirtió en ley sin firma ${shortDate(b.became_law_date)}`),
        override: tr(`Became law over a veto ${shortDate(b.became_law_date)}`, `Se convirtió en ley pese al veto ${shortDate(b.became_law_date)}`) }[lawHow(b)],
      detail: b.law_number ? tr(`Public Law ${b.law_number.replace(/^(Public Law|P\.?L\.?)\s*/i, "")}.`, `Ley Pública ${b.law_number.replace(/^(Public Law|P\.?L\.?)\s*/i, "")}.`) : tr("The public law number is added once assigned.", "El número de ley pública se agrega cuando se asigna."),
      to: billTo(b.congress, b.bill_type, b.number) });
  }
  // White House notices (#90): signed or vetoed per the White House, not yet on Congress.gov.
  const deskBills = deskR.data ?? [];
  const wh = deskBills.length ? (await db.from("white_house_notices").select("congress,bill_type,number,action,action_date,url").gte("action_date", from)).data ?? [] : [];
  for (const b of deskBills) {
    const n = wh.find((x) => x.congress === b.congress && x.bill_type === b.bill_type && x.number === b.number);
    if (!n) continue;
    b.wh = true;
    add({ key: `wh-${b.bill_type}${b.number}`, status: eventStatus(n.action === "signed" ? "law" : "vetoed"), day: n.action_date, body: "president", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: n.action === "signed" ? tr(`Signed into law ${shortDate(n.action_date)}`, `Firmado como ley ${shortDate(n.action_date)}`) : tr(`Vetoed ${shortDate(n.action_date)}`, `Vetado ${shortDate(n.action_date)}`),
      detail: tr("According to the White House; Congress.gov hasn't posted it yet.", "Según la Casa Blanca; Congress.gov aún no lo ha publicado."),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
  }
  for (const b of deskBills) {
    if (b.wh) continue;
    const due = signDeadline(b.presented_date);
    if (b.presented_date >= from) add({ key: `sent-${b.bill_type}${b.number}`, status: eventStatus("sent"), day: b.presented_date, body: "congress", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: tr(`Sent to the President ${shortDate(b.presented_date)}`, `Enviado al Presidente ${shortDate(b.presented_date)}`),
      detail: tr(`The President has until ${date(due)} to sign or veto it.`, `El Presidente tiene hasta el ${date(due)} para firmarlo o vetarlo.`),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
    if (due >= today && due <= until) add({ key: `due-${b.bill_type}${b.number}`, day: due, ahead: true, body: "president", title: `${billLabel(b)} · ${billName(b)}`, titleLang: "en",
      event: tr("Last day to sign or veto", "Último día para firmar o vetar"),
      detail: tr("If the President does neither, it becomes law without a signature (unless Congress has adjourned).", "Si el Presidente no hace ninguna de las dos cosas, se convierte en ley sin firma (salvo que el Congreso haya levantado sus sesiones)."),
      to: `${billTo(b.congress, b.bill_type, b.number)}#what-next` });
  }
  for (const c of uniqueDecisions(courtR.data ?? [])) {
    add({ key: `court-${c.term}-${c.docket}`, day: c.decided, body: "court", title: String(c.case_name).replace(/\s*Revisions?\s*:.*$/i, ""), titleLang: "en",
      event: c.vote_majority != null ? tr(`Decided ${c.vote_majority}–${c.vote_dissent ?? 0}`, `Decidido ${c.vote_majority}–${c.vote_dissent ?? 0}`) : tr("Decided", "Decidido"),
      detail: tr("Read the opinion and how each justice joined.", "Lea la opinión y cómo se sumó cada juez."), to: casePath(c) });
  }

  // What's scheduled.
  const up = upR.data ?? [];
  for (const e of up.filter((x) => x.kind === "convene")) {
    add({ key: e.event_id, day: e.event_date, ahead: true, time: e.event_time ? clockText(e.event_time) : null, clock: Boolean(e.event_time), body: "senate",
      event: tr("Senate meets", "Sesiona el Senado"), detail: e.title && !/^(senate\s+)?(convenes?|meets)\b/i.test(e.title) ? e.title : tr("Floor session.", "Sesión en el pleno."), detailLang: "en", to: "/week#coming-up" });
  }
  const floorDay = floorR.data?.[0];
  if (floorDay?.finished && floorDay.next_convenes && new Date(floorDay.next_convenes) > new Date()) {
    add({ key: "house-next", day: etYmd(floorDay.next_convenes), ahead: true, time: etTime(floorDay.next_convenes), clock: true, body: "house",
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
  const c = congressOn(today), ends = congressEnds(c);
  if (ends >= today && ends <= etYmd(Date.now() + 30 * DAY)) {
    add({ key: "congress-ends", day: ends, ahead: true, time: tr("Noon", "Mediodía"), body: "congress",
      event: tr(`The ${c}th Congress ends; the ${c + 1}th begins`, `Termina el ${c}.º Congreso; comienza el ${c + 1}.º`),
      detail: tr("Bills not yet law die and would have to be introduced again. Members elected in November take office.", "Los proyectos que no sean ley mueren y tendrían que presentarse de nuevo. Asumen los miembros elegidos en noviembre."),
      to: "/learn/congress-day-to-day" });
  }

  const grouped = groupSame(events);
  const past = grouped.filter((e) => e.day < today).sort((a, z) => sortKey(z) - sortKey(a));
  const now = grouped.filter((e) => e.day === today).sort((a, z) => sortKey(a) - sortKey(z));
  const ahead = grouped.filter((e) => e.day > today).sort((a, z) => sortKey(a) - sortKey(z));
  return { today, past, now, ahead };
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

const SHOWN = 4;
function GroupEntry({ e }) {
  const list = (ms) => <ul className="tl-members">{ms.map((m) => <li key={m.key}><Link to={m.to} lang={m.titleLang}>{m.title}</Link></li>)}</ul>;
  return (
    <li className={`tl-item tl-grouped${e.status ? ` bs-${e.status}` : ""}`}>
      <div className="tl-link">
        <span className="tl-top"><BranchTag body={e.body} compact /><BillStatusPill status={e.status} /></span>
        <span className="tl-event">{e.event}: {tr(`${e.members.length} bills`, `${e.members.length} proyectos`)}</span>
        {e.detail && <span className="tl-detail" lang={e.detailLang}>{e.detail}</span>}
        {list(e.members.slice(0, SHOWN))}
        {e.members.length > SHOWN && (
          <details className="tl-more"><summary>{tr(`and ${e.members.length - SHOWN} more`, `y ${e.members.length - SHOWN} más`)}</summary>{list(e.members.slice(SHOWN))}</details>
        )}
      </div>
    </li>
  );
}

function Entry({ e }) {
  if (e.members) return <GroupEntry e={e} />;
  return (
    <li className={`tl-item${e.status ? ` bs-${e.status}` : ""}`}>
      <Link to={e.to} className="tl-link">
        <span className="tl-top"><BranchTag body={e.body} compact />{e.time && <span className="tl-time">{e.time}{e.clock && /\d:\d\d/.test(e.time) ? etSuffix() : ""}</span>}<BillStatusPill status={e.status} /></span>
        {e.title && <span className="tl-title" lang={e.titleLang}>{e.title}</span>}
        <span className="tl-event">{e.event}</span>
        {e.detail && <span className="tl-detail" lang={e.detailLang}>{e.detail}</span>}
      </Link>
    </li>
  );
}

// A group (Today, Earlier, Coming up), with day headings; the first `show` entries, the rest under More.
function Group({ id, title, note, items, show, empty }) {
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
      {id !== "today" && <h3 className="tl-dayname">{weekdayDate(d.day, "short")}</h3>}
      <ul className="tl-list">{d.items.map((e) => <Entry key={e.key} e={e} />)}</ul>
    </div>
  ));
  return (
    <section className={`tl-group tl-${id}`} aria-labelledby={`tl-${id}-h`}>
      <h2 id={`tl-${id}-h`}>{title}</h2>
      {note && <p className="fine">{note}</p>}
      {!items.length ? <p className="fine">{empty}</p> : render(items.slice(0, show))}
      {items.length > show && (
        <details className="fold fold-inline">
          <summary><span className="fold-title">{tr(`${items.length - show} more`, `${items.length - show} más`)}</span></summary>
          {render(items.slice(show))}
        </details>
      )}
    </section>
  );
}

export default function Timeline() {
  const [s, setS] = useState(null);
  useEffect(() => { load().then(setS, () => setS({ failed: true })); }, []);
  if (!s) return <section className="timeline" aria-busy="true"><h2>{tr("Today", "Hoy")}</h2><p className="fine">{tr("Loading…", "Cargando…")}</p></section>;
  if (s.failed) return <p className="notice">{tr("Couldn't load what's happening right now. Try again shortly.", "No se pudo cargar lo que está pasando. Inténtelo de nuevo en un momento.")}</p>;
  return (
    <div className="timeline">
      <Group id="today" title={tr(`Today · ${weekdayDate(s.today, "short")}`, `Hoy · ${weekdayDate(s.today, "short")}`)} items={s.now} show={8}
        empty={tr("Nothing recorded yet today. Votes load every hour; the House floor every 15 minutes.", "Aún no hay nada registrado hoy. Las votaciones se cargan cada hora; el pleno de la Cámara cada 15 minutos.")} />
      <Group id="ahead" title={tr("Coming up", "Próximamente")} note={tr("Posted schedules for the next two weeks; they can change.", "Agendas publicadas para las próximas dos semanas; pueden cambiar.")} items={s.ahead} show={6}
        empty={tr("Nothing posted for the next two weeks yet.", "Aún no hay nada publicado para las próximas dos semanas.")} />
      <Group id="past" title={tr("Earlier", "Antes")} note={tr(`The last ${BACK} days.`, `Los últimos ${BACK} días.`)} items={s.past} show={8}
        empty={tr("Nothing in the last ten days.", "Nada en los últimos diez días.")} />
      <p className="fine tl-source">{tr("From the House and Senate clerks, Congress.gov and the Supreme Court. Final votes only; every vote is under ", "De las secretarías de la Cámara y el Senado, Congress.gov y la Corte Suprema. Solo votaciones finales; todas están en ")}<Link to="/votes">{tr("Votes", "Votaciones")}</Link>.</p>
    </div>
  );
}
