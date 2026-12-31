import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { date } from "../lib/format.js";
import { billsPath, parentCommitteePath } from "../lib/paths.js";
import { billName } from "../../lib/billTitles.js";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import Clamp from "./Clamp.jsx";
import BillLink from "./BillLink.jsx";
import MemberLink from "./MemberLink.jsx";
import VoteList from "./VoteList.jsx";
import { BillRow } from "./BillGroup.jsx";
import { PlainLead } from "./PlainSummary.jsx";
import { Empty } from "./SectionCard.jsx";
import { Fold, useFolds } from "./Fold.jsx";

// Everything on a topic past its laws, stopped bills and final votes. Each part loads when it's opened.
const IDS = ["committees", "sponsors", "lobbying", "all-votes", "resolutions"];
const SAMPLE = 300, LIST = 25;

export default function TopicMore({ area, congress, resolutions }) {
  const { open, toggle } = useFolds(IDS, true, `${area}|${congress}`);
  const fold = (id, title, summary, body, count) => <Fold id={id} title={title} summary={summary} count={count} level={3} open={open.has(id)} onToggle={toggle}>{body}</Fold>;
  return (
    <section className="tp-more">
      <h2 className="more-h">{tr("More on this topic", "Más sobre este tema")}</h2>
      <div className="folds">
        {fold("committees", tr("Committees", "Comités"), tr("Where these bills were sent for review", "Adónde se enviaron estos proyectos para su revisión"), <Committees area={area} congress={congress} />)}
        {fold("sponsors", tr("Sponsors", "Patrocinadores"), tr("Who introduced the most of these bills", "Quién presentó más de estos proyectos"), <Sponsors area={area} congress={congress} />)}
        {fold("lobbying", tr("Lobbying", "Cabildeo"), tr("The bills named by the most organizations", "Los proyectos que mencionan más organizaciones"), <Lobbied area={area} congress={congress} />)}
        {fold("all-votes", tr("Recent roll-call votes", "Votaciones nominales recientes"), tr("Every kind, including amendments and procedure", "De todo tipo, incluidas enmiendas y procedimiento"), <AllVotes area={area} congress={congress} />)}
        {resolutions.length > 0 && fold("resolutions", tr("Resolutions passed", "Resoluciones aprobadas"), tr("Statements and internal rules. They can't become law.", "Declaraciones y reglas internas. No pueden convertirse en ley."), <Resolutions rows={resolutions} area={area} congress={congress} />, resolutions.length)}
      </div>
      <p className="tp-links"><Link to={billsPath({ congress, issue: area, range: "congress" })}>{tr("Browse every bill on this topic", "Ver todos los proyectos sobre este tema")} →</Link>
        <Link to="/issues">{tr("Follow up to three issues, last 30 days", "Siga hasta tres temas, últimos 30 días")} →</Link></p>
    </section>
  );
}

// One request (or a few) when the section opens: null while loading, false if it failed.
function useLoad(load, deps) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    setData(null);
    load().then((d) => live && setData(d), () => live && setData(false));
    return () => { live = false; };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}
const rowsOf = ({ data, error }) => { if (error) throw error; return data ?? []; };
const Wait = ({ data }) => (data === null ? <p className="fine">{tr("Loading…", "Cargando…")}</p>
  : <p className="notice">{tr("Couldn't load this right now.", "No se pudo cargar esto en este momento.")}</p>);
const tally = (rows, id) => rows.reduce((m, r) => m.set(id(r), (m.get(id(r)) ?? 0) + 1), new Map());
// Counted over the bills with the most recent action: a count over every bill would mean reading thousands
// of rows in the browser.
const Sampled = () => <p className="fine">{tr(`Counted over the ${SAMPLE} most recently active records on this topic. Ordered by count, then alphabetically.`, `Contado entre los ${SAMPLE} registros de este tema con actividad más reciente. Por cantidad y luego alfabéticamente.`)}</p>;

function Committees({ area, congress }) {
  const list = useLoad(async () => {
    const rows = rowsOf(await db.from("committee_bills").select("committee_id").eq("congress", congress).eq("policy_area", area).order("latest_action_date", { ascending: false, nullsFirst: false }).limit(SAMPLE));
    const by = tally(rows, (r) => r.committee_id.slice(0, 4));
    if (!by.size) return [];
    const names = new Map(rowsOf(await db.from("committees").select("committee_id,name").in("committee_id", [...by.keys()])).map((c) => [c.committee_id, c.name]));
    return [...by].filter(([id]) => names.has(id)).map(([id, n]) => ({ id, n, name: names.get(id) })).sort((a, z) => z.n - a.n || a.name.localeCompare(z.name)).slice(0, 6);
  }, [area, congress]);
  if (!list) return <Wait data={list} />;
  if (!list.length) return <Empty>{tr("No committee referrals on record.", "No hay envíos a comités registrados.")}</Empty>;
  return <><ul className="plain">{list.map((c) => <li key={c.id}><Link to={parentCommitteePath(c.id)} lang="en">{c.name}</Link> <span className="fine">· {c.n}</span></li>)}</ul><Sampled /></>;
}

function Sponsors({ area, congress }) {
  const list = useLoad(async () => {
    const rows = rowsOf(await db.from("bill_list").select("sponsor_bioguide_id,sponsor_name,sponsor_party,sponsor_chamber,sponsor_state,sponsor_district").eq("congress", congress).eq("policy_area", area)
      .not("sponsor_bioguide_id", "is", null).order("latest_action_date", { ascending: false, nullsFirst: false }).limit(SAMPLE));
    const person = new Map(rows.map((r) => [r.sponsor_bioguide_id, r]));
    return [...tally(rows, (r) => r.sponsor_bioguide_id)].map(([id, n]) => ({ p: person.get(id), n })).sort((a, z) => z.n - a.n || a.p.sponsor_name.localeCompare(z.p.sponsor_name)).slice(0, 6);
  }, [area, congress]);
  if (!list) return <Wait data={list} />;
  if (!list.length) return <Empty>{tr("No sponsors on record.", "No hay patrocinadores registrados.")}</Empty>;
  return <><ul className="plain">{list.map(({ p, n }) => (
    <li key={p.sponsor_bioguide_id}><MemberLink p={{ bioguide_id: p.sponsor_bioguide_id, name: p.sponsor_name, party: p.sponsor_party, chamber: p.sponsor_chamber, state: p.sponsor_state, district: p.sponsor_district }} withTag /> <span className="fine">· {n}</span></li>
  ))}</ul><Sampled /></>;
}

function Lobbied({ area, congress }) {
  const list = useLoad(async () => rowsOf(await db.from("bill_list_lobbied").select("congress,bill_type,number,title,short_title,name,lobbying_clients")
    .eq("congress", congress).eq("policy_area", area).order("lobbying_clients", { ascending: false }).limit(10)), [area, congress]);
  const plain = usePlainSummaries(list || []);
  if (!list) return <Wait data={list} />;
  if (!list.length) return <Empty>{tr("No lobbying reports name bills on this topic yet.", "No hay informes de cabildeo que mencionen proyectos sobre este tema todavía.")}</Empty>;
  return (
    <>
      <ul className="bare items">{list.map((b) => <li key={b.number + b.bill_type} className="item"><span className="item-head"><BillLink b={b} /> <span className="fine">· {b.lobbying_clients.toLocaleString()} {tr("organizations", "organizaciones")}</span></span><Clamp lines={2}>{billName(b)}</Clamp><PlainLead map={plain} bill={b} /></li>)}</ul>
      <p className="fine">{tr("From LD-2 lobbying reports that name the bill. A listing doesn't say whether the organization supported or opposed it. The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.", "De informes de cabildeo LD-2 que mencionan el proyecto. La mención no dice si la organización lo apoyaba o se oponía. La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")}</p>
    </>
  );
}

function AllVotes({ area, congress }) {
  const list = useLoad(async () => rowsOf(await db.from("vote_list").select("*").eq("congress", congress).eq("policy_area", area).order("voted_at", { ascending: false }).limit(LIST)), [area, congress]);
  if (!list) return <Wait data={list} />;
  if (!list.length) return <Empty>{tr("No roll-call votes on record on this topic.", "No hay votaciones nominales registradas sobre este tema.")}</Empty>;
  return <><VoteList votes={list} /><p><Link to={`/votes?congress=${congress}&area=${encodeURIComponent(area)}`}>{tr("Search every vote on this topic", "Buscar todas las votaciones sobre este tema")} →</Link></p></>;
}

function Resolutions({ rows, area, congress }) {
  const shown = rows.slice(0, LIST);
  const plain = usePlainSummaries(shown);
  return (
    <>
      <ul className="bg-list">{shown.map((b) => <BillRow key={b.bill_type + b.number} b={b} plain={plain} meta={passedWords(b)} />)}</ul>
      {rows.length > LIST && <p className="fine">{tr(`The newest ${LIST} of ${rows.length}.`, `Las ${LIST} más recientes de ${rows.length}.`)} <Link to={billsPath({ congress, issue: area, range: "congress", reached: "chamber" })}>{tr("All bills and resolutions that passed a chamber", "Todos los proyectos y resoluciones aprobados por una cámara")}</Link></p>}
    </>
  );
}

// "Passed the House Dec 1, 2026", or both chambers with their dates.
export function passedWords(b) {
  const h = b.passed_house_date && date(b.passed_house_date), s = b.passed_senate_date && date(b.passed_senate_date);
  if (h && s) return tr(`Passed the House ${h} and the Senate ${s}`, `Aprobado por la Cámara el ${h} y por el Senado el ${s}`);
  return h ? tr(`Passed the House ${h}`, `Aprobado por la Cámara el ${h}`) : tr(`Passed the Senate ${s}`, `Aprobado por el Senado el ${s}`);
}
