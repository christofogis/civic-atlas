import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { NotesList, Ref } from "../components/Notes.jsx";
import { db } from "../lib/db.js";
import { ordinal, date } from "../lib/format.js";
import { areaFromSlug, areaName } from "../lib/policyAreas.js";
import { topicName, topicInSentence } from "../lib/topicNames.js";
import { sortLaws, splitPassed } from "../lib/topicBills.js";
import { congressOn, congressYears } from "../../lib/congress.js";
import { congressEnds } from "../../lib/whatNext.js";
import { useAmended } from "../lib/earlierText.js";
import { isNaming } from "../../lib/lawKind.js";
import { tr } from "../lib/lang.js";
import { useLang } from "../lib/i18n.jsx";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import { useBillStatuses, statusKey } from "../lib/useBillStatuses.js";
import { billsPath, areaPath } from "../lib/paths.js";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import { BillRow, usePassageVotes } from "../components/BillGroup.jsx";
import CountBars from "../components/CountBars.jsx";
import TopicVotes from "../components/TopicVotes.jsx";
import TopicMore, { passedWords } from "../components/TopicMore.jsx";

const CURRENT = congressOn();
const BILL = "congress,bill_type,number,title,short_title,name,passed_house_date,passed_senate_date,presented_date,vetoed_date,became_law_date,law_number,summary_text_replaced";
const SHOW = 5;
const key = (b) => `${b.congress}-${b.bill_type}-${b.number}`;

// One subject across a Congress, answer first: what became law, what passed one chamber and not the other,
// how the reader's own members voted on passage, then everything else folded. Lists follow fixed rules
// (src/lib/topicBills.js; Methods #topics), the same for every topic; no ranking of members.
export default function Topic() {
  const { slug } = useParams();
  const { lang } = useLang();
  const [params, setParams] = useSearchParams();
  const congress = Number(params.get("congress")) || CURRENT;
  const area = areaFromSlug(slug);
  const [state, setState] = useState({ status: "loading" });
  // The Congress before, for comparison (coverage starts with the 118th).
  const prev = congress - 1 >= 118 ? congress - 1 : null;

  useEffect(() => {
    if (!area) return undefined;
    let live = true;
    setState({ status: "loading" });
    const base = () => db.from("bills").select(BILL).eq("congress", congress).eq("policy_area", area);
    const stats = (c) => db.from("topic_stats").select("bills,passed_any,laws").eq("congress", c).eq("policy_area", area).maybeSingle();
    Promise.all([
      stats(congress), prev ? stats(prev) : { data: null },
      base().not("became_law_date", "is", null).limit(1000),
      base().is("became_law_date", null).or("passed_house_date.not.is.null,passed_senate_date.not.is.null").limit(1000),
    ]).then(([now, before, laws, passed]) => {
      if (!live) return;
      setState([now, laws, passed].some((r) => r.error) ? { status: "error" }
        : { status: "done", stats: now.data, before: before.data, laws: sortLaws(laws.data), ...splitPassed(passed.data) });
    }, () => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [area, congress]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (area) document.title = `${topicName(area)} · ${tr("Topics", "Temas")} · Civic Atlas`; }, [area, lang]);

  if (!area) return <main className="page"><h1>{tr("Topic not found", "Tema no encontrado")}</h1><p><Link to="/topics">{tr("All topics", "Todos los temas")}</Link></p></main>;
  const topic = topicInSentence(area), ord = ordinal(congress), inSession = congress === CURRENT;
  const n = state.laws?.length ?? 0;
  const src = <Ref id="src" text={tr("Sources: GovInfo Bill Status (Library of Congress); House Clerk and Senate.gov roll calls; LDA.gov.", "Fuentes: GovInfo Bill Status (Biblioteca del Congreso); votaciones del Secretario de la Cámara y de Senate.gov; LDA.gov.")} />;

  return (
    <main className="page wide topic-page">
      <p className="tp-crumb"><Link to="/topics">{tr("Topics", "Temas")}</Link> › {topicName(area)}</p>
      <h1>{state.status !== "done" ? topicName(area)
        : n === 0 ? tr(`No laws on ${topic} in the ${ord} Congress${inSession ? " yet" : ""}`, `${inSession ? "Todavía no hay" : "No hubo"} leyes sobre ${topic} en el ${ord} Congreso`)
        : tr(`${n} ${n === 1 ? "law" : "laws"} on ${topic} in the ${ord} Congress`, `${n} ${n === 1 ? "ley" : "leyes"} sobre ${topic} en el ${ord} Congreso`)}{src}</h1>
      <div className="tp-bar">
        <p className="fine">{tr("Official subject: ", "Tema oficial: ")}{areaName(area)} · <Link to="/methods#topics">{tr("How bills get a topic", "Cómo se asigna un tema")}</Link></p>
        <label>{tr("Congress", "Congreso")}{" "}
          <select value={congress} onChange={(e) => setParams({ congress: e.target.value })}>
            {Array.from({ length: CURRENT - 117 }, (_, i) => CURRENT - i).map((c) => <option key={c} value={c}>{ordinal(c)} ({congressYears(c)})</option>)}
          </select>
        </label>
      </div>
      {state.status === "loading" && <p>{tr("Loading…", "Cargando…")}</p>}
      {state.status === "error" && <p className="notice">{tr("Couldn't load this topic right now.", "No se pudo cargar este tema en este momento.")}</p>}
      {state.status === "done" && (
        <>
          {n === 0 && state.before?.laws > 0 && <p className="notice">{tr(`The ${ordinal(prev)} Congress made ${state.before.laws} ${state.before.laws === 1 ? "law" : "laws"} on this topic.`, `El ${ordinal(prev)} Congreso hizo ${state.before.laws} ${state.before.laws === 1 ? "ley" : "leyes"} sobre este tema.`)} <Link to={areaPath(area, prev)}>{tr("See them", "Verlas")}</Link></p>}
          <div className="tp-cols">
            <Laws key={`l${congress}${area}`} laws={state.laws} inSession={inSession} />
            <Funnel state={state} n={n} area={area} congress={congress} prev={prev} />
          </div>
          {state.both.length > 0 && <Both bills={state.both} />}
          <OneChamber key={`o${congress}${area}`} bills={state.one} congress={congress} inSession={inSession} />
          <TopicVotes area={area} congress={congress} />
          <TopicMore area={area} congress={congress} resolutions={state.resolutions} />
        </>
      )}
      <NotesList />
    </main>
  );
}

// "the Senate changed its text Dec 15, 2026": why a bill can sit under a topic its present name doesn't suggest
// (the Library of Congress gives the topic early on; H.R. 6703 was a health bill before it was America the Beautiful).
function textChange(b, amended) {
  const x = amended?.get(key(b));
  if (!x) return null;
  const ch = (x.senate ?? "") > (x.house ?? "") ? "senate" : "house";
  return ch === "senate" ? tr(`the Senate changed its text ${date(x.senate)}`, `el Senado cambió su texto el ${date(x.senate)}`) : tr(`the House changed its text ${date(x.house)}`, `la Cámara cambió su texto el ${date(x.house)}`);
}
function ShowAll({ total, onClick }) {
  return <button type="button" className="button-secondary" onClick={onClick}>{tr(`Show all ${total}`, `Mostrar los ${total}`)}</button>;
}
const AiNote = ({ plain }) => plain.size > 0 && <p className="fine">{tr("Lines marked AI are plain-language summaries of the official summary.", "Las líneas marcadas IA son resúmenes en lenguaje sencillo del resumen oficial.")}</p>;

function Laws({ laws, inSession }) {
  const [all, setAll] = useState(false);
  const shown = all ? laws : laws.slice(0, SHOW);
  const plain = usePlainSummaries(shown), votes = usePassageVotes(shown), amended = useAmended();
  const naming = laws.filter(isNaming).length;
  const meta = (b) => [tr(`Became law ${date(b.became_law_date)}`, `Ley desde el ${date(b.became_law_date)}`), b.law_number ?? tr("law number not yet assigned", "número de ley aún no asignado"),
    votes && !votes.get(key(b)) && tr("no recorded vote on passing it", "sin votación registrada para aprobarla"), textChange(b, amended)].filter(Boolean).join(" · ");
  return (
    <SectionCard id="laws" title={tr("Became law", "Se convirtieron en ley")}
      sub={laws.length > 1 && (naming > 0 && naming < laws.length ? tr(`Newest first. The ${naming} that only name something or make a coin or medal come last.`, `De la más reciente a la más antigua. Al final, ${naming} que solo dan un nombre o crean una moneda o medalla.`)
        : tr("Newest first.", "De la más reciente a la más antigua."))}>
      {laws.length === 0 ? <Empty>{inSession ? tr("No bills on this topic have become law yet.", "No hay proyectos sobre este tema que se hayan convertido en ley todavía.") : tr("No bills on this topic became law.", "Ningún proyecto sobre este tema se convirtió en ley.")}</Empty>
        : <ul className="bg-list">{shown.map((b) => <BillRow key={key(b)} b={b} plain={plain} votes={votes && votes.get(key(b))} meta={meta(b)} />)}</ul>}
      {laws.length > shown.length && <ShowAll total={laws.length} onClick={() => setAll(true)} />}
      <AiNote plain={plain} />
    </SectionCard>
  );
}

function Funnel({ state, n, area, congress, prev }) {
  const s = state.stats;
  if (!s) return null;
  // The laws and passed counts come from the same rows as the lists on this page.
  const passed = n + state.both.length + state.one.length + state.resolutions.length;
  const at = (reached) => billsPath({ congress, issue: area, range: "congress", reached });
  const b = state.before;
  return (
    <SectionCard className="tp-funnel" title={tr(`${n} of ${s.bills.toLocaleString()} became law`, `${n} de ${s.bills.toLocaleString()} se convirtieron en ley`)}>
      <CountBars label={tr("Bills on this topic by the furthest step reached", "Proyectos sobre este tema por el paso más avanzado")} rows={[
        { key: "i", name: tr("Bills and resolutions introduced", "Proyectos y resoluciones presentados"), value: s.bills, to: at() },
        { key: "p", name: tr("Passed at least one chamber", "Aprobados por al menos una cámara"), value: passed, to: at("chamber") },
        { key: "l", name: tr("Became law", "Se convirtieron en ley"), value: n, to: at("law") }]} />
      {b && <p className="tp-prev"><Link to={areaPath(area, prev)}>{tr(`The ${ordinal(prev)} Congress (${congressYears(prev)})`, `El ${ordinal(prev)} Congreso (${congressYears(prev)})`)}</Link>{tr(`: ${b.laws} of ${b.bills.toLocaleString()} became law.`, `: ${b.laws} de ${b.bills.toLocaleString()} se convirtieron en ley.`)}</p>}
      <p className="fine">{tr("A bill folded into a larger law isn't counted as a law here. The larger law counts under its own topic.", "Un proyecto incorporado a una ley mayor no se cuenta aquí como ley. La ley mayor cuenta en su propio tema.")}</p>
    </SectionCard>
  );
}

// Passed the House and the Senate without becoming law: with the President, vetoed, or in two versions.
function Both({ bills }) {
  const [all, setAll] = useState(false);
  const shown = all ? bills : bills.slice(0, SHOW);
  const plain = usePlainSummaries(shown), votes = usePassageVotes(shown), status = useBillStatuses(shown), amended = useAmended();
  const meta = (b) => [step(b), textChange(b, amended)].filter(Boolean).join(" · ");
  const step = (b) => (b.vetoed_date
    ? status.get(statusKey(b)) === "law" ? tr(`Vetoed ${date(b.vetoed_date)}; both chambers then overrode the veto`, `Vetado el ${date(b.vetoed_date)}; luego ambas cámaras anularon el veto`) : tr(`Vetoed ${date(b.vetoed_date)}`, `Vetado el ${date(b.vetoed_date)}`)
    : b.presented_date ? tr(`Sent to the President ${date(b.presented_date)}`, `Enviado al Presidente el ${date(b.presented_date)}`) : passedWords(b));
  return (
    <SectionCard id="both" title={tr(`${bills.length} passed both chambers, not recorded as law`, `${bills.length} aprobados por ambas cámaras, sin registro como ley`)}
      sub={tr("Each line says the last step on record: passed, sent to the President, or vetoed.", "Cada línea dice el último paso registrado: aprobado, enviado al Presidente o vetado.")}>
      <ul className="bg-list">{shown.map((b) => <BillRow key={key(b)} b={b} plain={plain} votes={votes && votes.get(key(b))} meta={meta(b)} />)}</ul>
      {bills.length > shown.length && <ShowAll total={bills.length} onClick={() => setAll(true)} />}
    </SectionCard>
  );
}

const SIDES = { all: () => true, house: (b) => b.passed_house_date, senate: (b) => b.passed_senate_date };
function OneChamber({ bills, congress, inSession }) {
  const [side, setSide] = useState("all");
  const [all, setAll] = useState(false);
  const list = useMemo(() => bills.filter(SIDES[side]), [bills, side]);
  const shown = all ? list : list.slice(0, SHOW);
  const plain = usePlainSummaries(shown), votes = usePassageVotes(shown);
  const count = (k) => bills.filter(SIDES[k]).length, n = bills.length;
  const label = { all: tr("All", "Todos"), house: tr("Passed the House only", "Solo la Cámara"), senate: tr("Passed the Senate only", "Solo el Senado") };
  return (
    <SectionCard id="passed" title={n === 0 ? tr("Passed one chamber, not the other", "Aprobados por una cámara, no por la otra") : tr(`${n} passed one chamber, not the other`, `${n} ${n === 1 ? "aprobado" : "aprobados"} por una cámara, no por la otra`)}
      sub={n > 0 && (inSession ? tr(`Newest first. Any not passed by both chambers when this Congress ends, at noon on ${date(congressEnds(congress))}, expire.`, `Del más reciente al más antiguo. Los que no aprueben ambas cámaras antes del mediodía del ${date(congressEnds(congress))}, cuando termina este Congreso, caducan.`)
        : tr("Newest first. They expired when this Congress ended.", "Del más reciente al más antiguo. Caducaron cuando terminó este Congreso."))}>
      {n === 0 ? <Empty>{tr("No bills on this topic at this stage.", "No hay proyectos sobre este tema en esta etapa.")}</Empty> : (
        <>
          {count("house") > 0 && count("senate") > 0 && (
            <div className="tp-sides" role="group" aria-label={tr("Show", "Mostrar")}>
              {Object.keys(SIDES).map((k) => <button key={k} type="button" aria-pressed={side === k} onClick={() => { setSide(k); setAll(false); }}>{label[k]} <strong>{count(k)}</strong></button>)}
            </div>
          )}
          <ul className="bg-list">{shown.map((b) => <BillRow key={key(b)} b={b} plain={plain} votes={votes && votes.get(key(b))} meta={passedWords(b)} />)}</ul>
          {list.length > shown.length && <ShowAll total={list.length} onClick={() => setAll(true)} />}
        </>
      )}
    </SectionCard>
  );
}
