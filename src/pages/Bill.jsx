import WhiteHouseNotice from "../components/WhiteHouseNotice.jsx";
import { floorWeekLive } from "../../lib/floorWeek.js";
import { topicSlug } from "../lib/policyAreas.js";
import LinkedText from "../components/LinkedText.jsx";
import { Disclosure, Fold, useFolds } from "../components/Fold.jsx";
import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { loadBill } from "../lib/billPage.js";
import { otherNames, billName } from "../../lib/billTitles.js";
import TextVersions from "../components/TextVersions.jsx";
// Loaded when its topic opens: it brings an XML parser the rest of the page doesn't need.
const BillParts = lazy(() => import("../components/BillParts.jsx"));
import Clamp from "../components/Clamp.jsx";
import { areaName } from "../lib/policyAreas.js";
import MeetingList from "../components/MeetingList.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { date, billLabel, ordinal, partyTag, partyName } from "../lib/format.js";
import { tr, getLang } from "../lib/lang.js";
import { committeeActionText } from "../../lib/committeeAction.js";
import { NotesList, NotesProvider, Ref } from "../components/Notes.jsx";
import { votePath } from "../lib/votePaths.js";
import { outcomeLine } from "../lib/votePlain.js";
import StatusBar from "../components/StatusBar.jsx";
import TextReplaced from "../components/TextReplaced.jsx";
import TextChangedNote from "../components/TextChangedNote.jsx";
import SummaryVersion from "../components/SummaryVersion.jsx";
import { whatNext } from "../../lib/whatNext.js";
import WhatNext from "../components/WhatNext.jsx";
import { billStatus, overrideState } from "../../lib/billStatus.js";
import BillStatusPill from "../components/BillStatusPill.jsx";
import { overrideVotes } from "../../lib/whatNext.js";
import Follow from "../components/Follow.jsx";
import { Explain } from "../components/Explain.jsx";
import { PlainSummary, PlainPoints } from "../components/PlainSummary.jsx";
import HowTheyVoted from "../components/HowTheyVoted.jsx";
import { billTrack, trackSentence } from "../../lib/billTrack.js";
import { isPassageVote } from "../../lib/weeklyBill.js";
import SaveToggle from "../components/SaveToggle.jsx";
import FloorDebate from "../components/FloorDebate.jsx";
import BillVotes from "../components/BillVotes.jsx";
import { Empty } from "../components/SectionCard.jsx";
import LearnLink from "../components/LearnLink.jsx";
import MemberLink from "../components/MemberLink.jsx";
import BillRelated from "../components/BillRelated.jsx";
import BillExtras from "../components/BillExtras.jsx";
import { LINK } from "../lib/linkText.js";
import { useHearingIds } from "../lib/useHearingIds.js";
import { billsPath, committeePath, hearingPath } from "../lib/paths.js";
import { memberBillPath } from "../lib/votePaths.js";
import CiteThis from "../components/CiteThis.jsx";
import { latestIngest } from "../lib/cite.js";
import { clockText } from "../lib/etClock.js";

const TYPES = new Set(["hr", "s", "hres", "sres", "hjres", "sjres", "hconres", "sconres"]);
const LOBBY_PREVIEW = 40;
const quarter = (k) => (k ? `Q${k % 10} ${Math.floor(k / 10)}` : "");
const filingUrl = (uuid) => `https://lda.gov/filings/public/filing/${uuid}/print/`;

// A section's source goes in the page's notes, cited from its heading.
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function Section({ title, source, children }) {
  return (
    <section className="section">
      <h3>{title}{source && <Ref id={`src-${slug(title)}`} text={<>{tr("Source", "Fuente")}: {source}</>} />}</h3>
      {children}
    </section>
  );
}

// Lobbyists on these reports who disclosed a former government job ("covered position"), as filed.
function FormerOfficials({ rows }) {
  const people = new Set(rows.map((r) => r.lobbyist_name)).size;
  return (
    <Disclosure className="former-officials" title={tr(`${people.toLocaleString()} lobbyist${people === 1 ? "" : "s"} on these reports listed a former government job`, `${people.toLocaleString()} cabilder${people === 1 ? "o" : "os"} en estos informes indic${people === 1 ? "ó" : "aron"} un cargo público anterior`)}>
      <p className="fine">{tr("The law requires lobbyists to list executive or legislative branch jobs held in the past 20 years. Positions are shown as the lobbyist filed them.", "La ley exige que los cabilderos indiquen cargos en el poder ejecutivo o legislativo de los últimos 20 años. Los cargos se muestran tal como se presentaron.")}</p>
      <table>
        <thead><tr><th>{tr("Lobbyist", "Cabildero")}</th><th>{tr("Former position, as filed", "Cargo anterior, tal como se presentó")}</th><th>{tr("For", "Para")}</th><th>{tr("Report", "Informe")}</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{r.lobbyist_name}</td>
              <td>{r.covered_position}</td>
              <td>{r.clients.join("; ")}</td>
              <td><a href={filingUrl(r.latest_filing_uuid)}>{quarter(r.last_quarter_key)}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length >= 500 && <p className="fine">{tr("Showing the first 500. Search every report at", "Se muestran los primeros 500. Busque todos los informes en")} <a href="https://lda.gov/filings/public/filing/search/">LDA.gov</a>.</p>}
    </Disclosure>
  );
}

// The record behind the track: each milestone's first date with the Library of Congress action
// code it comes from, the committee referrals, and the latest action, as published.
const MILESTONES = [
  ["introduced_date", "Introduced", "Presentado", null],
  ["reported_date", "Reported by committee", "Informado por el comité", "5000, 14000"],
  ["passed_house_date", "Passed or agreed to in House", "Aprobado o adoptado por la Cámara", "8000"],
  ["failed_house_date", "Failed in House", "Rechazado en la Cámara", "9000"],
  ["passed_senate_date", "Passed or agreed to in Senate", "Aprobado o adoptado por el Senado", "17000"],
  ["failed_senate_date", "Failed in Senate", "Rechazado en el Senado", "18000"],
  ["presented_date", "Presented to President", "Presentado al Presidente", "28000"],
  ["vetoed_date", "Vetoed", "Vetado", "31000"],
  ["became_law_date", "Became law", "Se convirtió en ley", "36000"],
];
function BillRecord({ b, referrals, source }) {
  return (
    <Section title={tr("The record behind the track", "El registro detrás de las etapas")} source={source}>
      <table>
        <thead><tr><th>{tr("Milestone", "Hito")}</th><th>{tr("First date", "Primera fecha")}</th><th>{tr("Action code", "Código de acción")}</th></tr></thead>
        <tbody>
          {MILESTONES.map(([k, en, es, code]) => (
            <tr key={k}><td>{tr(en, es)}</td><td>{b[k] ? date(b[k]) : <span className="fine">{tr("Not in the record", "No registrado")}</span>}</td><td className="fine">{code ?? "—"}</td></tr>
          ))}
        </tbody>
      </table>
      {b.law_number && <p>{tr("Law number", "Número de ley")}: {b.law_number}</p>}
      {referrals.length > 0 && (
        <>
          <h4>{tr("Committee referrals", "Remisiones a comités")}</h4>
          <ul className="plain">
            {referrals.map((r) => (
              <li key={r.committee_id}>
                <Link to={committeePath(r.committee_id)}>{r.committees?.name ?? r.committee_id}</Link>
                {r.first_activity_date && <span className="fine"> · {date(r.first_activity_date)}</span>}
                {committeeActionText(r.activities, getLang(), { short: true }) && <> · {committeeActionText(r.activities, getLang(), { short: true })}</>}
                {r.activities?.length > 0 && <span className="fine"> · {tr("Record", "Registro (en inglés)")}: {r.activities.join(", ")}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {b.latest_action_text && <p>{tr("Latest action", "Última acción")} ({date(b.latest_action_date)}): <LinkedText text={b.latest_action_text} congress={b.congress} /></p>}
      <p><a href={`${b.source_url}/all-actions`}>{tr("Every action on this bill at Congress.gov", "Todas las acciones sobre este proyecto en Congress.gov (en inglés)")}</a></p>
    </Section>
  );
}

export default function Bill() {
  const { congress: c, type: t, number: n } = useParams();
  const congress = Number(c), type = String(t ?? "").toLowerCase(), number = Number(n);
  const valid = Number.isInteger(congress) && TYPES.has(type) && Number.isInteger(number) && number > 0;
  const [state, setState] = useState({ status: "loading" });
  const { open, toggle } = useFolds(["debate", "cost", "steps", "parts", "text", "cosponsors", "hearings", "votes", "lobbying"], state.status === "done", `${congress}-${type}-${number}`);
  const hearingIds = useHearingIds(state.data?.scheduled ?? []);
  const [allLobbying, setAllLobbying] = useState(false);
  // The official (CRS) summary sits behind a tap when the plain one is shown; links to it open it.
  const crsRef = useRef(null);
  const openCrs = (e) => { e?.preventDefault(); if (crsRef.current) { crsRef.current.open = true; crsRef.current.scrollIntoView({ block: "start" }); } };
  const { hash } = useLocation();
  useEffect(() => { if (hash === "#crs-summary" && state.status === "done") openCrs(); }, [hash, state.status]);

  useEffect(() => {
    if (!valid) { setState({ status: "missing" }); return; }
    setState({ status: "loading" });
    setAllLobbying(false);
    loadBill(congress, type, number)
      .then((data) => setState(data.bill ? { status: "done", data } : { status: "missing" }))
      .catch(() => setState({ status: "error" }));
  }, [congress, type, number, valid]);

  useEffect(() => {
    const b = state.data?.bill;
    if (b) document.title = `${billLabel(b)} · Civic Atlas`;
  }, [state.data]);
  if (state.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (state.status === "missing") return <main className="page"><h1>{tr("Bill not found", "Proyecto no encontrado")}</h1><p>{tr("Bills from the 118th Congress (2023) on are covered.", "Se incluyen los proyectos desde el 118.º Congreso (2023).")} <Link to="/search">{tr(...LINK.search)}</Link></p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this page right now. Try again shortly.", "No se pudo cargar esta página. Inténtelo de nuevo en un momento.")}</p></main>;

  const { bill: b, resVotes, sponsor, cosponsors, votes, lobbying, lobbyTotal, freshness, scheduled, meetings, former, referrals, plain, simple, titles, cbo, reports, related } = state.data;
  const heading = billName(b);
  const status = billStatus(b, undefined, overrideState(overrideVotes(votes)));
  const aka = otherNames(titles, heading);
  if (b.short_title && b.short_title.trim().toLowerCase() !== heading.trim().toLowerCase()
      && !aka.some((x) => x.trim().toLowerCase() === b.short_title.trim().toLowerCase())) aka.unshift(b.short_title);
  const akaShown = aka;
  // What happened, in one sentence, first on every bill page.
  const sentence = trackSentence(billTrack(b, { referrals, votes, scheduled: scheduled.filter((e) => e.event_date >= new Date().toISOString().slice(0, 10)) }), date);
  // Floor items are dated by the Monday of their week, so this week's stay; other events must be ahead.
  const today = new Date().toISOString().slice(0, 10);
  const ahead = scheduled.filter((e) => (e.kind === "floor" && floorWeekLive(e.event_date, today)) || (e.kind !== "floor" && e.event_date >= today));
  const fresh = Object.fromEntries(freshness.map((f) => [f.job, f.last_success_at]));
  const updated = (job) => (fresh[job] ? tr(` Updated ${date(fresh[job])}.`, ` Actualizado el ${date(fresh[job])}.`) : "");
  const current = cosponsors.filter((x) => !x.withdrawn_date);
  const withdrawn = cosponsors.filter((x) => x.withdrawn_date);
  const byParty = Object.entries(current.reduce((acc, x) => ({ ...acc, [x.party ?? "Unknown"]: (acc[x.party ?? "Unknown"] ?? 0) + 1 }), {}))
    .sort((a, z) => a[0].localeCompare(z[0]));
  const shownLobbying = !lobbying ? [] : allLobbying ? lobbying : lobbying.slice(0, LOBBY_PREVIEW);
  const person = (p) => <MemberLink p={p} withTag />;

  const hasPlain = Boolean(plain && b.crs_summary);
  const crsSource = <>{tr("Congressional Research Service, via GovInfo · English only", "Servicio de Investigación del Congreso, vía GovInfo · solo en inglés")} · <Explain id="crs-summary">{tr("About", "Acerca de")}</Explain></>;
  const crsBody = b.crs_summary
    ? <p lang="en"><LinkedText text={b.crs_summary} congress={b.congress} terms /></p>
    : <p>{tr("The Congressional Research Service hasn't published a summary of this bill yet. The bill text is at Congress.gov.", "El Servicio de Investigación del Congreso todavía no ha publicado un resumen de este proyecto. El texto está en Congress.gov.")}</p>;

  return (
    <NotesProvider>
    <main className="page full bill-page">
      <header className="page-head">
        <div className="bs-head"><p className="note">{billLabel(b)} · <Link to={billsPath({ congress: b.congress })}>{ordinal(b.congress)} {tr("Congress", "Congreso")}</Link> · <Explain id="bill-types">{tr(`What's an ${billLabel(b).replace(/\s*\d+$/, "")}?`, `¿Qué es un ${billLabel(b).replace(/\s*\d+$/, "")}?`)}</Explain></p>{status && <Link to="/methods#bill-status" className="bs-pill-link" title={tr("What this means", "Qué significa")}><BillStatusPill status={status} /></Link>}</div>
        <h1 className="bill-title" lang="en">{heading}</h1>
        <p className="bill-happened">{tr(sentence.en, sentence.es)}</p>
        {/* Then what the bill does, in one line (the published AI plain lead, labeled, or the
            CRS summary when there is none), with the simpler version one tap away. */}
        <section className="bill-answer" aria-labelledby="what-it-does">
          <h2 id="what-it-does">{tr("What it does", "Qué hace")}</h2>
          {b.summary_text_replaced
            ? <TextReplaced bill={b} as="p" className="bill-answer-replaced" />
            : hasPlain
            ? <PlainSummary row={plain} simple={simple} bill={b} leadOnly onCrs={openCrs} />
            : <><div className="bill-answer-crs">{b.crs_summary ? <p lang="en"><Clamp lines={4}><LinkedText text={b.crs_summary} congress={b.congress} terms /></Clamp></p> : crsBody}</div>
              <p className="note">{tr("Official summary", "Resumen oficial")} · {crsSource}</p></>}
          {!b.summary_text_replaced && <SummaryVersion bill={b} which={hasPlain ? "ai" : "official"} />}
        </section>
      </header>

      <div className="bill-main">
      {hasPlain && plain.points_en?.length > 0 && (
        <div className="bill-summaries">
            <Disclosure title={tr("Main points (AI summary)", "Puntos principales (resumen por IA)")}>
              <PlainPoints row={plain} />
              <p className="note">{tr("Written by AI and checked against the official summary. ", "Escrito por IA y verificado contra el resumen oficial. ")}<Link to="/methods#bill-summaries">{tr("How it's made", "Cómo se hace")}</Link></p>
            </Disclosure>
        </div>
      )}
      <WhiteHouseNotice bill={b} />
      <HowTheyVoted bill={b} votes={votes} resVotes={resVotes} />
      <WhatNext bill={b} votes={votes} />
      <StatusBar bill={b} referrals={referrals} votes={votes} scheduled={ahead} showSentence={false} />
      {scheduled.length > 0 && (
        <div className="notice">
          <strong>{tr("Scheduled", "Programado")}</strong>
          <ul className="plain">
            {scheduled.map((e) => (
              <li key={e.event_id}>
                {e.kind === "floor"
                  ? <>{tr("On the", "En la")} <Link to="/week#floor">{tr("House floor schedule", "agenda del pleno de la Cámara")}</Link> {tr("for the week of", "para la semana del")} {date(e.event_date)}{e.category === "suspension" ? tr(" as a fast-track vote (needs two-thirds)", " como votación por vía rápida (requiere dos tercios)") : e.category === "rule" ? tr(" under a rule", " bajo una regla") : ""}.</>
                  : <>{e.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado")} {e.committee_id ? <Link to={committeePath(e.committee_id)}>{e.committee_name}</Link> : e.committee_name} {hearingIds.get(e.event_id) ? <Link to={hearingPath(hearingIds.get(e.event_id))}>{tr(e.kind, { hearing: "audiencia", markup: "sesión de enmiendas", meeting: "reunión" }[e.kind])}</Link> : tr(e.kind, { hearing: "audiencia", markup: "sesión de enmiendas", meeting: "reunión" }[e.kind])}, {date(e.event_date)}{e.event_time ? tr(` at ${clockText(e.event_time)} ET`, ` a las ${clockText(e.event_time)} (hora del Este)`) : ""}.</>}
                {" "}<a href={e.source_url} className="note">{tr("Schedule", "Agenda")}</a>
              </li>
            ))}
          </ul>
        </div>
      )}






      <h2 className="more-h">{tr("More about this bill", "Más sobre este proyecto")}</h2>
      <div className="folds">
      {b.crs_summary && (hasPlain || b.summary_text_replaced) && (
          <details className="fold" id="crs-summary" ref={crsRef}>
            <summary>
              <h2>{tr("Official summary (CRS)", "Resumen oficial (CRS)")}</h2>
              <span className="fold-summary">{tr("Written by the Congressional Research Service, Congress's own research staff", "Escrito por el Servicio de Investigación del Congreso, el personal de investigación del propio Congreso")}</span>
            </summary>
            <div className="fold-body">{crsBody}<p className="note">{crsSource}</p><SummaryVersion bill={b} /></div>
          </details>
      )}
      {votes.some(isPassageVote) && (
        <Fold id="debate" title={tr("What each side said on the floor", "Qué dijo cada parte en el pleno")} open={open.has("debate")} onToggle={toggle}
          summary={tr("One opening statement per party before each recorded vote to pass it, from the Congressional Record", "Una declaración inicial por partido antes de cada votación registrada para aprobarlo, del Registro del Congreso")}>
          <FloorDebate congress={b.congress} type={b.bill_type} number={b.number} />
          <p className="fine">{tr("If nothing shows here, the statements for this bill aren't in our records.", "Si aquí no aparece nada, las declaraciones de este proyecto no están en nuestros registros.")}</p>
        </Fold>
      )}
      <Fold id="steps" title={tr("Steps and actions", "Pasos y acciones")} open={open.has("steps")} onToggle={toggle}
        summary={tr("Each step's date as recorded, committee referrals, and the full list of actions", "La fecha registrada de cada paso, las remisiones a comités y la lista completa de acciones")}>
        <BillRecord b={b} referrals={referrals} source={tr(`GovInfo Bill Status (Library of Congress).${updated("bills")}`, `GovInfo Bill Status (Biblioteca del Congreso).${updated("bills")}`)} />
      </Fold>
      <Fold id="parts" title={tr("Every part of the bill", "Todas las partes del proyecto")} open={open.has("parts")} onToggle={toggle}
        summary={tr("Each section's heading and length, with a search, so any one talking point can be read against the whole bill", "El encabezado y la extensión de cada sección, con búsqueda, para leer cualquier argumento frente al proyecto completo")}>
        <Suspense fallback={<p>{tr("Loading…", "Cargando…")}</p>}><BillParts congress={congress} type={type} number={number} /></Suspense>
      </Fold>
      <Fold id="text" title={tr("Text versions", "Versiones del texto")} open={open.has("text")} onToggle={toggle}
        summary={tr("The official text, and which sections changed between versions", "El texto oficial y qué secciones cambiaron entre versiones")}>
        <TextVersions congress={congress} type={type} number={number} inFold />
      </Fold>
      <Fold id="cosponsors" title={tr("Cosponsors", "Copatrocinadores")} open={open.has("cosponsors")} onToggle={toggle}
        summary={current.length ? tr(`${current.length} cosponsor${current.length === 1 ? "" : "s"}`, `${current.length} copatrocinador${current.length === 1 ? "" : "es"}`) : tr("No cosponsors", "Sin copatrocinadores")}>

      <Section title={tr("Cosponsors", "Copatrocinadores")} source={tr(`GovInfo Bill Status (Library of Congress).${updated("bills")} Party and seat as of the day each member signed on.`, `GovInfo Bill Status (Biblioteca del Congreso).${updated("bills")} Partido y escaño a la fecha en que cada miembro se sumó.`)}>
        {current.length === 0 ? <Empty>{tr("No cosponsors on record.", "No hay copatrocinadores registrados.")}</Empty> : (
          <>
            <p>{tr(`${current.length} cosponsor${current.length === 1 ? "" : "s"}`, `${current.length} copatrocinador${current.length === 1 ? "" : "es"}`)}: {byParty.map(([p, k]) => `${k} ${partyName(p)}`).join(", ")}.</p>
            <ul className="plain columns">
              {current.map((x) => (
                <li key={x.bioguide_id}>{person(x)} <span className="fine">· {date(x.sponsored_date)}{x.is_original ? tr(" · original", " · original") : ""} · <Link to={memberBillPath(x.bioguide_id, b)} aria-label={tr(`${x.name}'s record on this bill`, `Registro de ${x.name} sobre este proyecto`)}>{tr("record", "registro")}</Link></span></li>
              ))}
            </ul>
          </>
        )}
        {withdrawn.length > 0 && (
          <p className="fine">{tr("Withdrawn", "Retirados")}: {withdrawn.map((x, i) => <span key={x.bioguide_id}>{i ? "; " : ""}<MemberLink p={x} /> ({date(x.withdrawn_date)})</span>)}</p>
        )}
      </Section>
      </Fold>

      {meetings.length > 0 && (
        <Fold id="hearings" title={tr("Committee hearings", "Audiencias de comités")} open={open.has("hearings")} onToggle={toggle}
          summary={tr(`${meetings.length} hearing${meetings.length === 1 ? "" : "s"} or markup${meetings.length === 1 ? "" : "s"} that listed this bill`, `${meetings.length} audiencia${meetings.length === 1 ? "" : "s"} o sesi${meetings.length === 1 ? "ón" : "ones"} que incluyeron este proyecto`)}>
        <Section title={tr("Committee hearings and markups", "Audiencias y sesiones de comités")} source={tr("Congress.gov committee meeting records, where the meeting lists this bill.", "Registros de reuniones de comités de Congress.gov que mencionan este proyecto.")}>
          <MeetingList meetings={meetings} />
        </Section>
        </Fold>
      )}

      <Fold id="votes" title={tr("Votes", "Votaciones")} open={open.has("votes")} onToggle={toggle}
        summary={votes.length ? tr(`${votes.length} recorded roll-call vote${votes.length === 1 ? "" : "s"}`, `${votes.length} votaci${votes.length === 1 ? "ón nominal registrada" : "ones nominales registradas"}`) : tr("No recorded roll-call votes", "No hay votaciones nominales registradas")}>
      <Section title={tr("Roll-call votes", "Votaciones nominales")} source={<>{tr("House Clerk and Senate.gov roll-call records.", "Registros de votaciones del Secretario de la Cámara y de Senate.gov.")} <Link to="/methods#vote-types">{tr("About vote types", "Sobre los tipos de votación")}</Link>.</>}>
        {resVotes?.length > 0 && <ResolutionVotes votes={resVotes} />}
        {votes.length === 0 ? <p>{resVotes?.length
          ? tr("No roll-call votes recorded under this bill's own number.", "No hay votaciones nominales registradas con el número de este proyecto.")
          : tr("No recorded roll-call votes on this bill. Many bills pass by voice vote or never reach the floor.", "No hay votaciones nominales registradas sobre este proyecto. Muchos proyectos se aprueban a viva voz o nunca llegan al pleno.")}</p> : (
          <BillVotes votes={votes} bill={b} />
        )}
        <LearnLink topic="how-to-read-a-vote" />
      </Section>

      </Fold>

      <Fold id="cost" title={tr("Cost estimate, committee report and related bills", "Estimación de costo, informe de comité y proyectos relacionados")} open={open.has("cost")} onToggle={toggle}
        summary={[cbo?.length ? tr(`${cbo.length} cost estimate${cbo.length === 1 ? "" : "s"}`, `${cbo.length} estimaci${cbo.length === 1 ? "ón" : "ones"} de costo`) : tr("No cost estimate on file", "Sin estimación de costo registrada"), related?.length ? tr(`${related.length} related bill${related.length === 1 ? "" : "s"}`, `${related.length} proyecto${related.length === 1 ? "" : "s"} relacionado${related.length === 1 ? "" : "s"}`) : null].filter(Boolean).join(" · ")}>
      <Section title={tr("Cost estimate, committee report and related bills", "Estimación de costo, informe de comité y proyectos relacionados")}
        source={tr(`GovInfo Bill Status (Library of Congress); cost estimates are CBO's own publications.${updated("bill-extras")}`, `GovInfo Bill Status (Biblioteca del Congreso); las estimaciones de costo son publicaciones de la CBO.${updated("bill-extras")}`)}>
        <BillExtras congress={b.congress} cbo={cbo} reports={reports} related={related} ready={!!fresh["bill-extras"]} />
      </Section>
      </Fold>
      <Fold id="lobbying" title={tr("Lobbying", "Cabildeo")} open={open.has("lobbying")} onToggle={toggle}
        summary={lobbying == null ? tr("Reports filed under the Lobbying Disclosure Act", "Informes presentados según la Ley de Divulgación de Cabildeo")
          : lobbyTotal ? tr(`${lobbyTotal.toLocaleString()} organization${lobbyTotal === 1 ? "" : "s"} reported lobbying on it`, `${lobbyTotal.toLocaleString()} organizaci${lobbyTotal === 1 ? "ón informó" : "ones informaron"} cabildeo sobre este proyecto`)
          : tr("No lobbying reports name this bill", "Ningún informe de cabildeo menciona este proyecto")}>
      <Section title={tr("Lobbying reports naming this bill", "Informes de cabildeo que mencionan este proyecto")}
        source={<>{tr("Quarterly lobbying reports (LD-2) filed under the Lobbying Disclosure Act, retrieved from LDA.gov.", "Informes trimestrales de cabildeo (LD-2) presentados según la Ley de Divulgación de Cabildeo, obtenidos de LDA.gov.")}{updated("lobbying")} {tr("The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.", "La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")} <Link to="/methods#lobbying">{tr(...LINK.aboutData)}</Link>.</>}>
        {lobbying == null ? <p className="notice">{tr("Lobbying reports didn't load. Reload the page to try again.", "Los informes de cabildeo no se cargaron. Vuelva a cargar la página para intentarlo de nuevo.")}</p>
          : lobbying.length === 0 ? <Empty>{tr("No lobbying reports on file name this bill.", "No hay informes de cabildeo registrados que mencionen este proyecto.")}</Empty> : (
          <>
            <p>
              {tr(`${lobbyTotal.toLocaleString()} organization${lobbyTotal === 1 ? "" : "s"} reported lobbying on this bill. A report lists the bill; it doesn't say whether the organization supported or opposed it.`,
                `${lobbyTotal.toLocaleString()} organizaci${lobbyTotal === 1 ? "ón informó" : "ones informaron"} cabildeo sobre este proyecto. Un informe menciona el proyecto; no dice si la organización lo apoyaba o se oponía.`)}
            </p>
            <table>
              <thead><tr><th>{tr("Client", "Cliente")}</th><th>{tr("Lobbying done by", "Cabildeo realizado por")}</th><th>{tr("Quarters", "Trimestres")}</th><th>{tr("Report", "Informe")}</th></tr></thead>
              <tbody>
                {shownLobbying.map((l) => {
                  const firms = l.registrants.filter((r) => r !== l.client_name);
                  return (
                    <tr key={l.client_id}>
                      <td>{l.client_name}</td>
                      <td>{firms.length ? firms.join("; ") : <span className="fine">{tr("In-house", "Interno")}</span>}</td>
                      <td>{l.quarters === 1 ? quarter(l.first_quarter_key) : `${l.quarters} (${quarter(l.first_quarter_key)}–${quarter(l.last_quarter_key)})`}</td>
                      <td><a href={filingUrl(l.latest_filing_uuid)}>{tr("Latest", "Último")}</a></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <DownloadCsv rows={lobbying} filename={`lobbying-${congress}-${type}${number}`} columns={[
              ["Client", (l) => l.client_name], ["Lobbying done by", (l) => l.registrants.join("; ")], ["Quarters", (l) => l.quarters],
              ["First quarter", (l) => quarter(l.first_quarter_key)], ["Last quarter", (l) => quarter(l.last_quarter_key)],
              ["Latest report", (l) => filingUrl(l.latest_filing_uuid)],
            ]} />
            {lobbying.length > LOBBY_PREVIEW && !allLobbying && (
              <p><button className="link" onClick={() => setAllLobbying(true)}>
                {lobbying.length < lobbyTotal ? tr(`Show ${lobbying.length.toLocaleString()} with the most quarters`, `Mostrar ${lobbying.length.toLocaleString()} con más trimestres`) : tr(`Show all ${lobbying.length.toLocaleString()}`, `Mostrar los ${lobbying.length.toLocaleString()}`)}
              </button></p>
            )}
            {former?.length > 0 && <FormerOfficials rows={former} />}
            {allLobbying && lobbying.length < lobbyTotal && (
              <p className="fine">{tr(`Showing ${lobbying.length.toLocaleString()} of ${lobbyTotal.toLocaleString()}. Search every report at`, `Se muestran ${lobbying.length.toLocaleString()} de ${lobbyTotal.toLocaleString()}. Busque todos los informes en`)} <a href="https://lda.gov/filings/public/filing/search/">LDA.gov</a>.</p>
            )}
          </>
        )}
        <LearnLink topic="lobbying" />
      </Section>
      </Fold>
      </div>
      </div>
      {/* Who, when and how to follow it: below where the bill stands, not above it. */}
      <section className="bill-meta" aria-labelledby="bill-meta-h">
        <h2 id="bill-meta-h" className="small">{tr("Names, sponsor and dates", "Nombres, patrocinador y fechas")}</h2>
        {/* The same note on every bill: the name is the sponsors' choice, not a description of the bill. */}
        <p className="note title-note">{tr("Name chosen by its sponsors", "Nombre elegido por sus patrocinadores")}</p>
        {akaShown.length > 0 && <p className="note aka">{tr("Also known as: ", "También conocido como: ")}<span lang="en">{akaShown.join("; ")}</span>{" "}
          (<a href={`${b.source_url}/titles`}>{tr("all titles at Congress.gov", "todos los títulos en Congress.gov")}</a>)</p>}
        <TextChangedNote bill={b} votes={votes} />
        {heading !== b.title && <p className="lede"><Clamp lines={3} lang={null}><span className="note">{tr("Official title: ", "Título oficial: ")}</span><span lang="en">{b.title}</span></Clamp></p>}

        <dl className="facts">
          {sponsor && <><dt>{tr("Sponsor", "Patrocinador")}</dt><dd>{person(sponsor)} <Link to={memberBillPath(sponsor.bioguide_id, b)} className="note">{tr("their record on this bill", "su registro sobre este proyecto")}</Link></dd></>}
          <dt>{tr("Introduced", "Presentado")}</dt><dd>{date(b.introduced_date)}</dd>
          {b.policy_area && <><dt>{tr("Policy area", "Área de política")}</dt><dd><Link to={`/topic/${topicSlug(b.policy_area)}?congress=${b.congress}`}>{areaName(b.policy_area)}</Link></dd></>}
          {b.latest_action_text && <><dt>{tr("Latest action", "Última acción")}</dt><dd>{date(b.latest_action_date)}<div className="fine-plain"><LinkedText text={b.latest_action_text} congress={b.congress} /></div></dd></>}
        </dl>
        <p className="note"><a href={b.source_url}>{tr("Full text, actions and history at Congress.gov", "Texto completo, acciones e historial en Congress.gov (en inglés)")}</a></p>
        <Follow feed={`/api/feed/bill/${b.congress}/${b.bill_type}/${b.number}`} />
        <CiteThis title={`${billLabel(b)}, ${ordinal(b.congress)} Congress: ${heading}`} path={`/bill/${b.congress}/${b.bill_type}/${b.number}`} asOf={latestIngest(freshness, /^(bills|votes-\d+)$/)} />
        <SaveToggle bill={{ congress: b.congress, type: b.bill_type, number: b.number }} />
      </section>
      <BillRelated bill={b} sponsor={sponsor} referrals={referrals} />
      <NotesList />
    </main>
    </NotesProvider>
  );
}

// House votes on a resolution acting on this bill (#17). The resolution's title, as the Clerk printed
// it, says what it did (a rule for debate, or agreeing to the Senate's changes); no reading of ours.
function ResolutionVotes({ votes }) {
  return (
    <div className="res-votes">
      <h4>{tr("House votes on resolutions that act on this bill", "Votaciones de la Cámara sobre resoluciones que actúan sobre este proyecto")}</h4>
      <p className="fine">{tr("The House records these under the resolution's number (H.Res.); its title says what it did.", "La Cámara las registra con el número de la resolución (H.Res.); su título dice qué hizo (en inglés).")}</p>
      <ul className="plain">
        {votes.map((v) => (
          <li key={v.vote_id}>
            <Link to={votePath(v)}>{date(v.voted_at)}</Link> · <strong>{outcomeLine(v).text}</strong> · H.Res. {v.bill_number}: <span lang="en">{v.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
